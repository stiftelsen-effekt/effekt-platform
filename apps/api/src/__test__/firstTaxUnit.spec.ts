import { afterEach, describe, expect, it, vi } from "vitest";
import { DAO } from "../custom_modules/DAO";
import { donationHelpers } from "../custom_modules/donationHelpers";
import { connectDonationsForFirstTaxUnit } from "../custom_modules/tax";

describe("connectDonationsForFirstTaxUnit", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("copies the campaign codes to the KID that takes over earlier years' donations", async () => {
    const distribution = { kid: "111", donorId: 7, taxUnitId: null, causeAreas: [] };
    vi.spyOn(DAO.distributions, "getAllByDonor").mockResolvedValue({
      donorID: 7,
      distributions: [distribution],
    } as any);
    vi.spyOn(DAO.distributions, "connectFirstTaxUnit").mockResolvedValue(undefined as any);
    vi.spyOn(DAO.donations, "getByDonorId").mockResolvedValue([
      { id: 1, KID: "111", timestamp: new Date("2020-06-01") },
    ] as any);
    vi.spyOn(donationHelpers, "createKID").mockResolvedValue("999");
    const add = vi.spyOn(DAO.distributions, "add").mockResolvedValue(true);
    const copyCodes = vi
      .spyOn(DAO.donationReferralCodes, "copyBetweenKIDs")
      .mockResolvedValue(undefined);
    const move = vi.spyOn(DAO.donations, "updateKIDBeforeTimestamp").mockResolvedValue(true);

    await connectDonationsForFirstTaxUnit(7, 3);

    expect(add.mock.calls[0][0]).toStrictEqual({ ...distribution, kid: "999" });
    expect(copyCodes.mock.calls).toStrictEqual([["111", "999"]]);
    expect(move.mock.calls[0].slice(0, 2)).toStrictEqual(["111", "999"]);
  });
});
