import { describe, expect, it } from "vitest";
import { RecurringDonation, ShareType } from "../types/Enums";
import { SUBMIT_DONATION_PANE_EVENT, submitDonationPaneProps } from "./submitDonationPaneEvent";

describe("submitDonationPaneProps", () => {
  it("keeps the event name the Plausible funnels use", () => {
    expect(SUBMIT_DONATION_PANE_EVENT).toBe("SubmitDonationPane");
  });

  it("describes each cause area the donation goes to and whether it uses the standard split", () => {
    expect(
      submitDonationPaneProps({
        recurring: RecurringDonation.RECURRING,
        sum: 700,
        causeAreaIds: [1, 2],
        causeAreaDistributionType: { 1: ShareType.STANDARD, 2: ShareType.CUSTOM },
      }),
    ).toEqual({ recurring: 1, sum: 700, shareType: "1-true,2-false" });
  });

  it("treats a cause area without a distribution type as the standard split", () => {
    expect(
      submitDonationPaneProps({
        recurring: RecurringDonation.NON_RECURRING,
        sum: 2995,
        causeAreaIds: [1],
        causeAreaDistributionType: {},
      }),
    ).toEqual({ recurring: 0, sum: 2995, shareType: "1-true" });
  });

  it("marks the global smart distribution", () => {
    expect(
      submitDonationPaneProps({
        recurring: RecurringDonation.NON_RECURRING,
        sum: 1000,
        causeAreaIds: [1, 2],
        causeAreaDistributionType: {},
        smartDistribution: true,
      }).shareType,
    ).toBe("smart");
  });
});
