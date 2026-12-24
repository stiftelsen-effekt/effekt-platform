import { describe, it, afterEach, expect, vi } from "vitest";
import { DAO } from "../../custom_modules/DAO";

describe("DAO vipps", () => {
  describe("getAgreements", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("breaks ties on the agreement id for every sort column, so pages don't overlap", async () => {
      const queryStub = vi.spyOn(DAO, "query").mockResolvedValue([[], []]);
      for (const id of ["full_name", "kid", "amount", "chargeDay", "created", "status"]) {
        for (const desc of [true, false]) {
          await DAO.vipps.getAgreements({ id, desc }, 0, 10);
          const direction = desc ? "DESC" : "ASC";
          expect(queryStub.mock.lastCall![0]).toMatch(
            new RegExp(`ORDER BY \\w+ ${direction}, FA\\.ID ${direction}\\s+LIMIT`),
          );
        }
      }

      await DAO.vipps.getAgreements(undefined, 0, 10);
      expect(queryStub.mock.lastCall![0]).toMatch(/ORDER BY ID DESC\s+LIMIT/);
    });
  });
});
