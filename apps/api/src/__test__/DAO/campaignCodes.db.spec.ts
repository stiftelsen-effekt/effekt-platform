import { describe, it, beforeAll, afterAll, expect } from "vitest";
import * as mysql from "mysql2/promise";
import { DAO } from "../../custom_modules/DAO";
import { updateDonation } from "../../custom_modules/donationsService";

/**
 * Campaign codes and KID reuse against a real MySQL: a KID with a code is not reused, an edit that
 * keeps the split keeps it. Skipped
 * unless CAMPAIGN_CODES_TEST_DB_URL points at a local, migrated database with the seeded payment
 * methods, cause areas and organizations, e.g. the dev environment's:
 *
 *   CAMPAIGN_CODES_TEST_DB_URL=mysql://root:effekt-local@127.0.0.1:3307/EffektDonasjonDB_Local \
 *     pnpm test src/__test__/DAO/campaignCodes.db.spec.ts
 *
 * The spec adds its own donor, distributions and donations, and deletes them again.
 */
const url = process.env.CAMPAIGN_CODES_TEST_DB_URL;
const isLocal = !!url && /@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url);

// New KIDs for every run, so a run that was killed before its cleanup doesn't break the next one
const kidBase = 99000000 + Math.floor(Math.random() * 499999) * 2;
const PLAIN = String(kidBase);
const CODED = String(kidBase + 1);
const CODE = "DBSPECCODE";

(isLocal ? describe : describe.skip)(
  "campaign codes against MySQL",
  { timeout: 30000 },
  function () {
    let pool: mysql.Pool;
    let originalPool: mysql.Pool | undefined;
    let donorId: number;
    let paymentId: number;
    let causeAreas: any[];
    let sql: (q: string, p?: unknown[]) => Promise<any>;

    const split = () => ({ donorId, taxUnitId: null, causeAreas });
    const addDonation = async (kid: string, time: string) =>
      (
        await sql(
          `INSERT INTO Donations (Donor_ID, Payment_ID, sum_confirmed, timestamp_confirmed, transaction_cost, KID_fordeling)
           VALUES (?, ?, 100, ?, 0, ?)`,
          [donorId, paymentId, time, kid],
        )
      ).insertId as number;

    beforeAll(async () => {
      pool = mysql.createPool({ uri: url!, timezone: "+00:00", connectionLimit: 3 });
      sql = async (q, p) => (await pool.query<any>(q, p))[0];
      originalPool = DAO.dbPool as any;
      DAO.dbPool = pool as any;

      donorId = (
        await sql("INSERT INTO Donors (email, full_name) VALUES (?, ?)", [
          `campaign-codes-${Date.now()}@example.org`,
          "Campaign Code Spec",
        ])
      ).insertId;
      paymentId = (await sql("SELECT ID FROM Payment ORDER BY ID LIMIT 1"))[0].ID;
      const [org] = await sql(
        "SELECT ID, cause_area_ID FROM Organizations WHERE cause_area_ID IS NOT NULL ORDER BY ID LIMIT 1",
      );
      causeAreas = [
        {
          id: org.cause_area_ID,
          percentageShare: "100",
          standardSplit: false,
          organizations: [{ id: org.ID, percentageShare: "100" }],
        },
      ];
      await DAO.distributions.add({ kid: CODED, ...split() } as any);
      await sql(
        "INSERT INTO Donation_referral_codes (KID, Referral_code, Timestamp) VALUES (?, ?, '2026-12-10 12:00:00')",
        [CODED, CODE],
      );
    });

    afterAll(async () => {
      if (donorId) {
        await sql("DELETE FROM Donation_referral_codes WHERE KID = ?", [CODED]);
        await sql("DELETE FROM Donations WHERE Donor_ID = ?", [donorId]);
        await sql(
          `DELETE CAO FROM Distribution_cause_area_organizations CAO
           JOIN Distribution_cause_areas CA ON CA.ID = CAO.Distribution_cause_area_ID
           JOIN Distributions D ON D.KID = CA.Distribution_KID WHERE D.Donor_ID = ?`,
          [donorId],
        );
        await sql(
          `DELETE CA FROM Distribution_cause_areas CA
           JOIN Distributions D ON D.KID = CA.Distribution_KID WHERE D.Donor_ID = ?`,
          [donorId],
        );
        await sql("DELETE FROM Distributions WHERE Donor_ID = ?", [donorId]);
        await sql("DELETE FROM Donors WHERE ID = ?", [donorId]);
      }
      DAO.dbPool = originalPool as any;
      await pool.end();
    });

    it("never reuses a KID with a code, except for the donation already on it", async () => {
      expect(await DAO.distributions.getKIDbySplit(split())).toBeNull();
      expect(await DAO.distributions.getKIDbySplit(split(), 0, 8, CODED)).toBe(CODED);

      await DAO.distributions.add({ kid: PLAIN, ...split() } as any);
      expect(await DAO.distributions.getKIDbySplit(split())).toBe(PLAIN);
      expect(await DAO.distributions.getKIDbySplit(split(), 0, 8, CODED)).toBe(CODED);
    });

    it("keeps a donation on its KID when it is edited without changing the split", async () => {
      const id = await addDonation(CODED, "2026-12-10 12:05:00");
      const donation = await DAO.donations.getByID(id);
      await updateDonation(donation, { sum: 150 }, { kid: CODED, ...split() } as any);
      expect((await sql("SELECT KID_fordeling FROM Donations WHERE ID = ?", [id]))[0]).toEqual({
        KID_fordeling: CODED,
      });
    });
  },
);
