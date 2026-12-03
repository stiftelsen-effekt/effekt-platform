// One mysql2 login before `prisma migrate deploy`, so MySQL's caching_sha2_password cache holds
// the migrate user's password when Prisma connects (see migrate-deploy.mjs and docs/deploy.md).
//
// After Cloud SQL restarts, the first login needs caching_sha2's full exchange, and how that must
// go depends on whether the server treats the connection as secure:
// - not secure: the client asks for the server's RSA key and sends the password encrypted with it
//   (`mysql --get-server-public-key`). Through the Auth Proxy this is the case (2026-11-04).
// - secure: the server reads the password in clear text, and a request for its key is taken as a
//   wrong password ("Access denied"). Over Cloud Run's /cloudsql socket after the 2026-12-02
//   maintenance, the RSA login was denied with the right password, which fits this case.
// So try the RSA login first, then, only over the /cloudsql socket, the clear-text one. That
// socket ends in Cloud Run's Cloud SQL connector inside the job's own sandbox, which forwards over
// TLS, so the clear text never leaves the machine unencrypted. Never send it in clear over TCP.

/**
 * @param {{ user: string, password: string, socket?: string | null, host?: string, port?: number }} target
 * @param {{ createConnection: (options: object) => Promise<{ query: (sql: string) => Promise<unknown>, end: () => Promise<void> }>,
 *           netConnect: (...args: unknown[]) => unknown, log?: (line: string) => void }} deps
 * @returns {Promise<"rsa" | "cleartext-socket">} the way that signed in
 */
export async function warmLogin(target, { createConnection, netConnect, log = console.log }) {
  const { user, password, socket, host, port = 3306 } = target;
  const attempts = [
    {
      name: "rsa",
      // A stream (not socketPath, which mysql2 counts as secure) makes mysql2 ask for the RSA key
      options: { stream: () => (socket ? netConnect(socket) : netConnect(port, host)) },
    },
  ];
  if (socket) attempts.push({ name: "cleartext-socket", options: { socketPath: socket } });

  const failures = [];
  for (const { name, options } of attempts) {
    try {
      const conn = await createConnection({ user, password, ...options });
      try {
        await conn.query("SELECT 1");
      } finally {
        await conn.end();
      }
      log(`Signed in once with mysql2 (${name})`);
      return name;
    } catch (err) {
      const reason = `${err?.code ?? "error"}: ${err?.message ?? err}`;
      failures.push(`${name} → ${reason}`);
      log(`mysql2 login (${name}) failed: ${reason}`);
    }
  }
  throw new Error(
    `Could not sign in as ${user} (${failures.join("; ")}). If every way says Access denied, ` +
      "check the password in the DB_URL secret against the Cloud SQL user (docs/deploy.md).",
  );
}
