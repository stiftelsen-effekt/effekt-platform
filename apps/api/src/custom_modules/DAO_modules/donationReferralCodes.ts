import { DAO } from "../DAO";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
  codeEnteredBefore,
  codeEnteredBeforeAgreement,
  normalizeReferralCode,
} from "../referralCode";

export type DonationReferralCode = {
  ID: number;
  KID: string | null;
  Referral_code: string;
  Timestamp: Date;
};

async function add(kid: string, referralCode: string): Promise<void> {
  const normalized = normalizeReferralCode(referralCode);
  if (!normalized) return;

  await DAO.execute(
    `
    INSERT INTO Donation_referral_codes (KID, Referral_code)
    VALUES (?, ?)
    `,
    [kid, normalized],
  );
}

/** The donation's campaign codes: those on its KID that were entered before it was made */
const donationCodesSql = `
    FROM Donations D
    INNER JOIN Donation_referral_codes C ON C.KID = D.KID_fordeling
      AND ${codeEnteredBefore("C", "D.timestamp_confirmed")}
    WHERE D.ID = ?`;

/** Whether the donation has a campaign code, so it needs a KID of its own when it is moved */
async function donationHasCode(donationId: number): Promise<boolean> {
  const [rows] = await DAO.query<RowDataPacket[]>(`SELECT 1 ${donationCodesSql} LIMIT 1`, [
    donationId,
  ]);
  return rows.length > 0;
}

/**
 * Copies the donation's campaign codes, with the time they were entered, to the KID it is about to
 * be moved to. Call it before the donation's KID is updated, and only with a KID that is the
 * donation's alone.
 */
async function copyToNewKID(
  donationId: number,
  newKID: string,
  connection?: PoolConnection,
): Promise<void> {
  const sql = `
    INSERT INTO Donation_referral_codes (KID, Referral_code, Timestamp)
    SELECT ?, C.Referral_code, C.Timestamp ${donationCodesSql}`;
  const params = [newKID, donationId];
  if (connection) await connection.query<ResultSetHeader>(sql, params);
  else await DAO.query(sql, params);
}

/** Whether another donation is on the donation's KID too */
async function donationSharesKID(donationId: number): Promise<boolean> {
  const [rows] = await DAO.query<RowDataPacket[]>(
    `SELECT 1 FROM Donations D
     INNER JOIN Donations Other ON Other.KID_fordeling = D.KID_fordeling AND Other.ID <> D.ID
     WHERE D.ID = ? LIMIT 1`,
    [donationId],
  );
  return rows.length > 0;
}

/** Whether the donation would lose a campaign code if its time was changed to this */
async function losesCodeAt(donationId: number, timestamp: Date): Promise<boolean> {
  const [rows] = await DAO.query<RowDataPacket[]>(
    `SELECT 1 ${donationCodesSql} AND NOT (${codeEnteredBefore("C", "CAST(? AS DATETIME)")}) LIMIT 1`,
    [donationId, timestamp],
  );
  return rows.length > 0;
}

/**
 * Moves the time of the donation's campaign codes back to `timestamp` where they would otherwise be
 * too late for it. Call it before the donation's time is updated, and only when the KID is the
 * donation's alone: the codes would count for older donations on it too.
 */
async function moveCodesBackTo(
  donationId: number,
  timestamp: Date,
  connection: PoolConnection,
): Promise<void> {
  await connection.query<ResultSetHeader>(
    `UPDATE Donation_referral_codes C
     INNER JOIN Donations D ON D.KID_fordeling = C.KID
       AND ${codeEnteredBefore("C", "D.timestamp_confirmed")}
     SET C.Timestamp = CAST(? AS DATETIME)
     WHERE D.ID = ? AND NOT (${codeEnteredBefore("C", "CAST(? AS DATETIME)")})`,
    [timestamp, donationId, timestamp],
  );
}

/** A Vipps agreement's campaign codes: those on its KID that were entered before it was made */
const vippsAgreementCodesSql = `
    FROM Vipps_agreements A
    INNER JOIN Donation_referral_codes C ON C.KID = A.KID
      AND ${codeEnteredBeforeAgreement("C", "A.timestamp_created")}
    WHERE A.ID = ?`;

/** Whether the agreement has a campaign code, so it needs a KID of its own when it is changed */
async function vippsAgreementHasCode(agreementId: string): Promise<boolean> {
  const [rows] = await DAO.query<RowDataPacket[]>(`SELECT 1 ${vippsAgreementCodesSql} LIMIT 1`, [
    agreementId,
  ]);
  return rows.length > 0;
}

/**
 * Copies the agreement's campaign codes to the KID it is about to be moved to, so its later
 * charges count for them too. Call it before the agreement's KID is updated, and only with a KID
 * that is the agreement's alone.
 */
async function copyFromVippsAgreement(agreementId: string, newKID: string): Promise<void> {
  await DAO.query(
    `INSERT INTO Donation_referral_codes (KID, Referral_code, Timestamp)
     SELECT ?, C.Referral_code, C.Timestamp ${vippsAgreementCodesSql}`,
    [newKID, agreementId],
  );
}

/**
 * Copies every campaign code of a KID to a new KID that takes over some of its donations or its
 * agreement. The times are kept, so a code still only counts for what came after it.
 */
async function copyBetweenKIDs(
  sourceKID: string,
  newKID: string,
  connection?: PoolConnection,
): Promise<void> {
  const sql = `
    INSERT INTO Donation_referral_codes (KID, Referral_code, Timestamp)
    SELECT ?, C.Referral_code, C.Timestamp FROM Donation_referral_codes C WHERE C.KID = ?`;
  const params = [newKID, sourceKID];
  if (connection) await connection.query<ResultSetHeader>(sql, params);
  else await DAO.query(sql, params);
}

export const donationReferralCodes = {
  donationSharesKID,
  losesCodeAt,
  moveCodesBackTo,
  vippsAgreementHasCode,
  copyFromVippsAgreement,
  copyBetweenKIDs,
  add,
  donationHasCode,
  copyToNewKID,
};
