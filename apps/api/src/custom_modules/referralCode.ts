export const MAX_REFERRAL_CODE_LENGTH = 128;

/**
 * Normalize a widget referral / campaign code. Empty or whitespace-only values
 * are treated as absent so we do not store blank rows.
 */
export function normalizeReferralCode(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

/**
 * SQL condition: the code in `codeAlias` was entered before the donation was made at `receivedAt`,
 * so it can belong to it. Codes are stored per KID, and KIDs used to be reused across codes, so a
 * KID can have donations from before its code was entered. The slack is for payments that only have
 * a date (stored as midnight UTC): the code can be entered up to a day later, and its timestamp is
 * on the DB clock (UTC+2, docs/timestamps.md), so one day is too short.
 */
export const codeEnteredBefore = (codeAlias: string, receivedAt: string) =>
  `${codeAlias}.Timestamp <= ${receivedAt} + INTERVAL 2 DAY`;

/**
 * The same for an agreement made at `createdAt`. No slack: both times are on the DB clock, and the
 * code is stored before the agreement is made.
 */
export const codeEnteredBeforeAgreement = (codeAlias: string, createdAt: string) =>
  `${codeAlias}.Timestamp <= ${createdAt}`;

/** SQL subquery: the distinct campaign codes of a KID that can belong to the row, latest first */
export const campaignCodesSql = (
  kid: string,
  receivedAt: string,
  enteredBefore = codeEnteredBefore,
) => `(
      SELECT GROUP_CONCAT(DISTINCT DRC.Referral_code ORDER BY DRC.Timestamp DESC SEPARATOR ', ')
      FROM Donation_referral_codes DRC
      WHERE DRC.KID = ${kid} AND ${enteredBefore("DRC", receivedAt)}
    )`;
