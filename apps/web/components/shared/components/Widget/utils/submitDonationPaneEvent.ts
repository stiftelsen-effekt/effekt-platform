import { RecurringDonation, ShareType } from "../types/Enums";

/**
 * The Plausible event sent when the donor leaves the amount step with "Next". Both donation
 * funnels in Plausible (single donation and agreement) use it as their second step, so the
 * name must stay "SubmitDonationPane", as the pre-rewrite widget sent it.
 */
export const SUBMIT_DONATION_PANE_EVENT = "SubmitDonationPane";

export type SubmitDonationPaneInput = {
  recurring: RecurringDonation;
  sum: number;
  /** The cause areas the donation goes to, in the order to list them. */
  causeAreaIds: number[];
  causeAreaDistributionType: Record<number, ShareType>;
  /** The donor picked the global smart distribution rather than individual cause areas. */
  smartDistribution?: boolean;
};

/**
 * Props in the same shape as the pre-rewrite event: recurring (1 or 0), the total sum, and
 * shareType as `<causeAreaId>-<true if standard split>` per cause area, comma separated
 * ("smart" for the global smart distribution).
 */
export const submitDonationPaneProps = ({
  recurring,
  sum,
  causeAreaIds,
  causeAreaDistributionType,
  smartDistribution = false,
}: SubmitDonationPaneInput) => ({
  recurring,
  sum,
  shareType: smartDistribution
    ? "smart"
    : causeAreaIds
        .map((id) => `${id}-${causeAreaDistributionType[id] !== ShareType.CUSTOM}`)
        .join(","),
});
