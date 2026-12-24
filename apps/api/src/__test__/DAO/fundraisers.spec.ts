import { describe, it, afterEach, expect, vi } from "vitest";
import { DAO } from "../../custom_modules/DAO";

describe("DAO fundraisers", () => {
  describe("getList", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("breaks ties on the fundraiser id for every sort column, so pages don't overlap", async () => {
      const queryStub = vi.spyOn(DAO, "query").mockResolvedValue([[], []]);
      for (const id of ["registered", "donor", "totalSum", "donationCount", "averageDonation"]) {
        for (const desc of [true, false]) {
          await DAO.fundraisers.getList(0, 10, undefined, { id, desc });
          const direction = desc ? "DESC" : "ASC";
          expect(queryStub.mock.lastCall![0]).toMatch(
            new RegExp(`ORDER BY\\s+\\w+ ${direction}, fundraiser_id ${direction} --`),
          );
        }
      }

      await DAO.fundraisers.getList(0, 10, undefined, { id: "id", desc: true });
      expect(queryStub.mock.lastCall![0]).toMatch(/ORDER BY\s+fundraiser_id DESC --/);

      // Without a sort
      await DAO.fundraisers.getList(0, 10);
      expect(queryStub.mock.lastCall![0]).toMatch(
        /ORDER BY\s+fundraiser_registered ASC, fundraiser_id ASC --/,
      );
    });
  });
});
