import { describe, it, beforeAll, afterAll, expect, vi } from "vitest";
import * as mysql from "mysql2/promise";
import { DAO } from "../../custom_modules/DAO";
import { updateDonation } from "../../custom_modules/donationsService";
import { detachDonationFromFundraiser } from "../../custom_modules/fundraiserDonations";
import * as mail from "../../custom_modules/mail";
import { updateAgreementDistribution } from "../../custom_modules/vippsService";
import { RequestLocale } from "../../middleware/locale";

/**
 * Campaign codes and KID reuse against a real MySQL: a KID with a code is not reused, an edit that
 * keeps the split keeps it, and a code only shows on donations made after it was entered. Skipped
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
    let earlierDonorId: number;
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
      earlierDonorId = (
        await sql("INSERT INTO Donors (email, full_name) VALUES (?, ?)", [
          `campaign-codes-earlier-${Date.now()}@example.org`,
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
        await sql(
          `DELETE C FROM Donation_referral_codes C
           JOIN Distributions D ON D.KID = C.KID WHERE D.Donor_ID IN (?, ?)`,
          [donorId, earlierDonorId ?? 0],
        );
        await sql("DELETE FROM Vipps_agreements WHERE donorID = ?", [donorId]);
        await sql("DELETE FROM Donations WHERE Donor_ID IN (?, ?)", [donorId, earlierDonorId ?? 0]);
        await sql(
          `DELETE CAO FROM Distribution_cause_area_organizations CAO
           JOIN Distribution_cause_areas CA ON CA.ID = CAO.Distribution_cause_area_ID
           JOIN Distributions D ON D.KID = CA.Distribution_KID WHERE D.Donor_ID IN (?, ?)`,
          [donorId, earlierDonorId ?? 0],
        );
        await sql(
          `DELETE CA FROM Distribution_cause_areas CA
           JOIN Distributions D ON D.KID = CA.Distribution_KID WHERE D.Donor_ID IN (?, ?)`,
          [donorId, earlierDonorId ?? 0],
        );
        await sql("DELETE FROM Distributions WHERE Donor_ID IN (?, ?)", [
          donorId,
          earlierDonorId ?? 0,
        ]);
        await sql("DELETE FROM Donors WHERE ID IN (?, ?)", [donorId, earlierDonorId ?? 0]);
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

    it("shows and filters the code only on donations made after it was entered", async () => {
      const before = await addDonation(CODED, "2026-11-01 12:00:00");
      const sameDay = await addDonation(CODED, "2026-12-10 00:00:00");
      const after = await addDonation(CODED, "2026-12-12 12:00:00");

      const byId = new Map(
        (await DAO.donations.getByDonorId(donorId)).map((d: any) => [d.id, d.campaignCode]),
      );
      expect([before, sameDay, after].map((id) => byId.get(id))).toEqual([null, CODE, CODE]);

      const { rows } = await DAO.donations.getAll(
        { id: "timestamp", desc: true },
        0,
        50,
        { campaignCode: CODE },
        RequestLocale.NO,
      );
      const ids = rows.map((row: any) => row.id);
      expect(ids).toContain(after);
      expect(ids).toContain(sameDay);
      expect(ids).not.toContain(before);
      expect(rows.every((row: any) => row.campaignCode === CODE)).toBe(true);
    });

    const kidAndCodes = async (id: number) => {
      const [{ KID }] = await sql("SELECT KID_fordeling AS KID FROM Donations WHERE ID = ?", [id]);
      const codes = await sql(
        "SELECT Referral_code AS code, Timestamp AS time FROM Donation_referral_codes WHERE KID = ?",
        [KID],
      );
      return { KID: KID as string, codes };
    };

    it("takes the code along to a KID of its own when a donation is moved", async () => {
      const original = await kidAndCodes(await addDonation(CODED, "2026-12-13 12:00:00"));
      expect(original.codes).toHaveLength(1);

      // PLAIN has the same split and is on this donor: without a code the donation would go there
      const id = await addDonation(CODED, "2026-12-13 12:00:00");
      expect(await detachDonationFromFundraiser({ id, KID: CODED })).not.toBe(PLAIN);
      const detached = await kidAndCodes(id);
      expect([PLAIN, CODED]).not.toContain(detached.KID);
      expect(detached.codes).toEqual(original.codes);

      // To another donor, through the edit form's path
      await updateDonation(await DAO.donations.getByID(id), {}, {
        kid: detached.KID,
        ...split(),
        donorId: earlierDonorId,
      } as any);
      const moved = await kidAndCodes(id);
      expect(moved.KID).not.toBe(detached.KID);
      expect(moved.codes).toEqual(original.codes);
      await sql("DELETE FROM Donations WHERE ID = ?", [id]);
    });

    it("sets, changes and clears the code of one donation on a shared KID", async () => {
      const codeOf = async (id: number) => (await DAO.donations.getByID(id)).campaignCode;
      const edit = async (id: number, code: string | null) =>
        updateDonation(await DAO.donations.getByID(id), {}, undefined, code);
      const other = await addDonation(CODED, "2026-12-14 12:00:00");
      // From before the code was entered on the KID, so a code set by hand must not be hidden
      const id = await addDonation(CODED, "2026-10-01 12:00:00");
      expect(await codeOf(id)).toBeNull();

      await edit(id, "BYHAND");
      const own = await kidAndCodes(id);
      expect([PLAIN, CODED]).not.toContain(own.KID);
      expect(await codeOf(id)).toBe("BYHAND");
      expect(await codeOf(other)).toBe(CODE);

      // Alone on its KID now: changed in place
      await edit(id, "CHANGED");
      expect((await kidAndCodes(id)).KID).toBe(own.KID);
      expect(await codeOf(id)).toBe("CHANGED");
      await edit(id, null);
      expect(await kidAndCodes(id)).toEqual({ KID: own.KID, codes: [] });

      // Clearing on a shared KID moves the donation off it; the others keep the code
      await edit(other, null);
      expect((await kidAndCodes(other)).KID).not.toBe(CODED);
      expect(await codeOf(other)).toBeNull();
      expect(
        (await sql("SELECT COUNT(*) AS n FROM Donation_referral_codes WHERE KID = ?", [CODED]))[0]
          .n,
      ).toBe(1);
    });

    const codesOn = async (kid: string) =>
      sql(
        "SELECT Referral_code AS code, Timestamp AS time FROM Donation_referral_codes WHERE KID = ?",
        [kid],
      );
    /** The same organization, but with the cause area's standard split: another split than split() */
    const otherSplit = () => ({
      ...split(),
      causeAreas: causeAreas.map((area) => ({ ...area, standardSplit: true })),
    });

    it("keeps the code on a Vipps agreement when its split changes", async () => {
      vi.spyOn(mail, "sendVippsAgreementChange").mockResolvedValue(true as any);
      const addAgreement = (id: string, created: string) =>
        sql(
          `INSERT INTO Vipps_agreements (ID, donorID, KID, amount, status, monthly_charge_day, agreement_url_code, timestamp_created)
           VALUES (?, ?, ?, 100, 'ACTIVE', 1, 'spec', ?)`,
          [id, donorId, CODED, created],
        );
      await addAgreement("spec-cc-coded", "2026-12-10 12:01:00");
      await addAgreement("spec-cc-older", "2026-11-01 12:00:00");

      const coded = await updateAgreementDistribution("spec-cc-coded", otherSplit());
      const older = await updateAgreementDistribution("spec-cc-older", otherSplit());
      if (!coded.ok || !older.ok) throw new Error("expected both agreements to be updated");
      expect(coded.KID).not.toBe(CODED);
      expect(await codesOn(coded.KID)).toEqual(await codesOn(CODED));
      // Started before the code was entered: it never had it, and doesn't get it
      expect(older.KID).not.toBe(coded.KID);
      expect(await codesOn(older.KID)).toEqual([]);

      // A later charge counts for the campaign
      const charge = await addDonation(coded.KID, "2027-02-01 00:00:00");
      const donation = (await DAO.donations.getByDonorId(donorId)).find(
        (d: any) => d.id === charge,
      );
      expect(donation?.campaignCode).toBe(CODE);
      await sql("DELETE FROM Vipps_agreements WHERE donorID = ?", [donorId]);
    });

    it("keeps the code when a donation's date is moved back", async () => {
      const codeOf = async (id: number) =>
        (await DAO.donations.getByDonorId(donorId)).find((d: any) => d.id === id)?.campaignCode;
      const older = await addDonation(CODED, "2026-11-15 12:00:00");
      const newDate = new Date("2026-11-10T12:00:00Z");

      // On a shared KID: moved to its own, so the older donation doesn't get the code
      const id = await addDonation(CODED, "2026-12-15 12:00:00");
      await updateDonation(await DAO.donations.getByID(id), { timestamp: newDate });
      expect((await kidAndCodes(id)).KID).not.toBe(CODED);
      expect(await codeOf(id)).toBe(CODE);
      expect(await codeOf(older)).toBeNull();

      // Alone on its KID: stays there
      const { KID } = await kidAndCodes(id);
      await updateDonation(await DAO.donations.getByID(id), {
        timestamp: new Date("2026-10-01T12:00:00Z"),
      });
      expect((await kidAndCodes(id)).KID).toBe(KID);
      expect(await codeOf(id)).toBe(CODE);

      // Together with a new split
      const both = await addDonation(CODED, "2026-12-15 12:00:00");
      await updateDonation(await DAO.donations.getByID(both), { timestamp: newDate }, {
        kid: CODED,
        ...otherSplit(),
      } as any);
      expect(await codeOf(both)).toBe(CODE);

      // One that never had the code doesn't get it
      await updateDonation(await DAO.donations.getByID(older), { timestamp: newDate });
      expect((await kidAndCodes(older)).KID).toBe(CODED);
      expect(await codeOf(older)).toBeNull();
      await sql("DELETE FROM Donations WHERE ID IN (?)", [[older, id, both]]);
    });

    it("changes the code of an agreement through its only payment", async () => {
      vi.spyOn(mail, "sendVippsAgreementChange").mockResolvedValue(true as any);
      const agreementKID = String(kidBase + 2000000);
      await DAO.distributions.add({ kid: agreementKID, ...split() } as any);
      await sql(
        `INSERT INTO Vipps_agreements (ID, donorID, KID, amount, status, monthly_charge_day, agreement_url_code, timestamp_created)
         VALUES ('spec-cc-first', ?, ?, 100, 'ACTIVE', 1, 'spec', '2026-12-01 12:00:00')`,
        [donorId, agreementKID],
      );
      const id = await addDonation(agreementKID, "2026-12-15 00:00:00");
      await updateDonation(await DAO.donations.getByID(id), {}, undefined, "AGREEMENT");
      expect((await kidAndCodes(id)).KID).toBe(agreementKID);
      await updateDonation(await DAO.donations.getByID(id), {}, undefined, "CORRECTED");

      const list = await DAO.agreements.getList({
        filter: { campaignCode: "CORRECTED" },
        sort: { id: "created", desc: true },
        page: 0,
        limit: 10,
      });
      expect(list.rows.map((row) => [row.id, row.campaignCode])).toEqual([
        ["spec-cc-first", "CORRECTED"],
      ]);
      // Dated early enough to follow the agreement when its split changes
      const changed = await updateAgreementDistribution("spec-cc-first", otherSplit());
      if (!changed.ok) throw new Error("expected the agreement to be updated");
      expect((await codesOn(changed.KID)).map((row: any) => row.code)).toEqual(["CORRECTED"]);
      await sql("DELETE FROM Donations WHERE ID = ?", [id]);
      await sql("DELETE FROM Vipps_agreements WHERE donorID = ?", [donorId]);
    });

    it("doesn't put a new code on a KID others can be using", async () => {
      // An agreement without payments, on the split the donation is moved to in the same save
      const agreementKID = String(kidBase + 3000000);
      await DAO.distributions.add({
        kid: agreementKID,
        ...split(),
        donorId: earlierDonorId,
      } as any);
      const id = await addDonation(CODED, "2026-11-01 12:00:00");
      await updateDonation(
        await DAO.donations.getByID(id),
        {},
        { kid: CODED, ...split(), donorId: earlierDonorId } as any,
        "NEWCODE",
      );
      expect((await kidAndCodes(id)).KID).not.toBe(agreementKID);
      expect((await DAO.donations.getByID(id)).campaignCode).toBe("NEWCODE");
      expect(await codesOn(agreementKID)).toEqual([]);

      // The only payment on an ordinary KID, which can be handed out again
      const reusable = await addDonation(agreementKID, "2026-12-15 12:00:00");
      await updateDonation(await DAO.donations.getByID(reusable), {}, undefined, "NEWCODE");
      expect((await kidAndCodes(reusable)).KID).not.toBe(agreementKID);
      expect(await codesOn(agreementKID)).toEqual([]);
      await sql("DELETE FROM Donations WHERE ID IN (?, ?)", [id, reusable]);
    });

    it("keeps the code on an AvtaleGiro agreement and on its earlier donations", async () => {
      const agreementKID = `${kidBase + 1000000}00`;
      const historyKID = `${kidBase + 1000000}01`;
      await DAO.distributions.add({ kid: agreementKID, ...split() } as any);
      await DAO.donationReferralCodes.add(agreementKID, CODE);
      const before = await codesOn(agreementKID);
      const first = await addDonation(agreementKID, "2027-01-05 00:00:00");

      await DAO.avtalegiroagreements.replaceDistribution(
        { kid: agreementKID, ...split() } as any,
        historyKID,
        otherSplit() as any,
      );
      expect(before).toHaveLength(1);
      expect(await codesOn(agreementKID)).toEqual(before);
      expect(await kidAndCodes(first)).toEqual({ KID: historyKID, codes: before });

      // Changed once more: still one copy on each KID
      const secondHistoryKID = `${kidBase + 1000000}02`;
      const second = await addDonation(agreementKID, "2027-02-05 00:00:00");
      await DAO.avtalegiroagreements.replaceDistribution(
        { kid: agreementKID, ...otherSplit() } as any,
        secondHistoryKID,
        split() as any,
      );
      expect(await codesOn(agreementKID)).toEqual(before);
      expect(await kidAndCodes(second)).toEqual({ KID: secondHistoryKID, codes: before });
      expect(await kidAndCodes(first)).toEqual({ KID: historyKID, codes: before });
      await sql("DELETE FROM AvtaleGiro_replaced_distributions WHERE Replacement_KID IN (?, ?)", [
        historyKID,
        secondHistoryKID,
      ]);
    });

    it("doesn't take along a code that was entered after the donation", async () => {
      const id = await addDonation(CODED, "2026-11-01 12:00:00");
      expect(await detachDonationFromFundraiser({ id, KID: CODED })).toBe(PLAIN);
      expect((await kidAndCodes(id)).codes).toEqual([]);
    });

    it("allows for the DB clock when a payment only has a date", async () => {
      // Entered at 23:30 in Oslo on 10 December, 00:30 on the 11th on the DB clock (UTC+2)
      const code = `${CODE}LATE`;
      await sql(
        "INSERT INTO Donation_referral_codes (KID, Referral_code, Timestamp) VALUES (?, ?, '2026-12-11 00:30:00')",
        [CODED, code],
      );
      const id = await addDonation(CODED, "2026-12-10 00:00:00");
      const donation = (await DAO.donations.getByDonorId(donorId)).find((d: any) => d.id === id);
      await sql("DELETE FROM Donation_referral_codes WHERE KID = ? AND Referral_code = ?", [
        CODED,
        code,
      ]);
      expect(donation?.campaignCode).toContain(code);
    });

    it("shows the code on the donor and on agreements made after it was entered", async () => {
      // A donor whose only donation is from before the code: neither shown nor found by the filter
      await sql(
        `INSERT INTO Donations (Donor_ID, Payment_ID, sum_confirmed, timestamp_confirmed, transaction_cost, KID_fordeling)
         VALUES (?, ?, 100, '2026-11-01 12:00:00', 0, ?)`,
        [earlierDonorId, paymentId, CODED],
      );
      const earlier = await DAO.donors.getAll(
        { id: "id", desc: true },
        0,
        10,
        { donorId: earlierDonorId } as any,
        RequestLocale.NO,
      );
      expect(earlier.rows.map((row: any) => row.campaignCode)).toEqual([null]);

      const donors = await DAO.donors.getAll(
        { id: "id", desc: true },
        0,
        10,
        { donorId: null, campaignCode: CODE } as any,
        RequestLocale.NO,
      );
      expect(donors.rows.map((row: any) => [row.id, row.campaignCode])).toEqual([[donorId, CODE]]);

      const agreements = [
        ["spec-cc-before", "2026-12-10 11:59:00"],
        ["spec-cc-after", "2026-12-10 12:01:00"],
      ];
      for (const [id, created] of agreements) {
        await sql(
          `INSERT INTO Vipps_agreements (ID, donorID, KID, amount, status, monthly_charge_day, agreement_url_code, timestamp_created)
           VALUES (?, ?, ?, 100, 'ACTIVE', 1, 'spec', ?)`,
          [id, donorId, CODED, created],
        );
      }
      const list = await DAO.agreements.getList({
        filter: { campaignCode: CODE },
        sort: { id: "created", desc: true },
        page: 0,
        limit: 10,
      });
      expect(list.rows.map((row) => [row.id, row.campaignCode])).toEqual([["spec-cc-after", CODE]]);
    });
  },
);
