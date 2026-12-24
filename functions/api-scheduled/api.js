const TOKEN_URL = "https://gieffektivt.eu.auth0.com/oauth/token";
const AUDIENCE = "https://data.gieffektivt.no";

// A token is replaced this long before it expires
const EXPIRY_MARGIN_MS = 5 * 60 * 1000;

// Kept between requests for as long as the instance lives. Auth0 has a monthly quota of
// machine-to-machine tokens (1,000), and the gift card SMS job alone runs 288 times a day.
let cached = null;

async function getToken() {
  if (cached && cached.expiresAt > Date.now() + EXPIRY_MARGIN_MS) return cached.token;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.CLIENTID,
      client_secret: process.env.CLIENTSECRET,
      audience: AUDIENCE,
      grant_type: "client_credentials",
    }),
  });
  if (response.status !== 200) throw new Error(`Could not get access token (${response.status})`);

  const { access_token, expires_in } = await response.json();
  cached = { token: access_token, expiresAt: Date.now() + expires_in * 1000 };
  return access_token;
}

/**
 * Calls effektapi with the access token. A 401 means that the token was rejected before the job
 * started (e.g. the signing key was rotated), so it is safe to try once more with a new token.
 */
async function callApi(url, { method }) {
  const send = async () =>
    fetch(url, { method, headers: { authorization: "Bearer " + (await getToken()) } });

  const response = await send();
  if (response.status !== 401) return response;
  cached = null;
  return send();
}

/** Forgets the token. Used by tests. */
function resetToken() {
  cached = null;
}

module.exports = { callApi, resetToken };
