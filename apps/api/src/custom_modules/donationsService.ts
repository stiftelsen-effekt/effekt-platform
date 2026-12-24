import { DAO } from "./DAO";
import { donationHelpers } from "./donationHelpers";
import { validateDistribution } from "./distribution";
import { sendDonationReceipt } from "./mail";
import { Distribution, DistributionInput } from "../schemas/types";

const config = require("../config");

/**
 * Finds the KID of an existing distribution with the same split, or creates a new
 * distribution with a fresh KID. Shared by POST /distributions and the tRPC procedures.
 * Throws if the distribution is invalid (see validateDistribution).
 */
export async function createDistribution(
  distribution: DistributionInput,
  metaOwnerId: number | null = null,
): Promise<{ KID: string; newDistribution: boolean }> {
  const validatedDistribution = validateDistribution(distribution);

  const existing = await DAO.distributions.getKIDbySplit(validatedDistribution);

  if (existing) {
    return { KID: existing, newDistribution: false };
  }

  const KID = await donationHelpers.createKID();

  await DAO.distributions.add(
    {
      kid: KID,
      ...validatedDistribution,
    },
    metaOwnerId,
  );

  return { KID, newDistribution: true };
}

/**
 * Registers a confirmed donation on an existing KID, optionally sending a receipt
 * (receipts are only sent in production). Shared by POST /donations/confirm and tRPC.
 * @returns The new donation id
 */
export async function confirmDonation(donation: {
  KID: string;
  paymentMethodId: number;
  sum: number;
  timestamp: Date;
  externalRef: string | null;
  metaOwnerId: number | null;
  sendReceipt: boolean;
}): Promise<number> {
  const donationID = await DAO.donations.add(
    donation.KID,
    donation.paymentMethodId,
    donation.sum,
    donation.timestamp,
    donation.externalRef,
    donation.metaOwnerId,
  );

  if (config.env === "production" && donation.sendReceipt) await sendDonationReceipt(donationID);

  return donationID;
}

type ExistingDonation = Awaited<ReturnType<typeof DAO.donations.getByID>>;

/**
 * Updates a donation's fields and, if a distribution is given, moves the donation to the
 * KID matching that distribution (reusing an existing KID with the same split, or creating a
 * new one). Fundraiser KIDs are kept and their cause areas updated in place.
 * Shared by PUT /donations/:id and tRPC.
 */
export async function updateDonation(
  existingDonation: ExistingDonation,
  changes: {
    paymentId?: number;
    paymentExternalRef?: string;
    sum?: number;
    transactionCost?: number;
    timestamp?: Date;
    metaOwnerId?: number;
  },
  distribution?: Distribution | DistributionInput,
  /** The donation's campaign code from now on, null for none. Unchanged if undefined. */
  campaignCode?: string | null,
): Promise<void> {
  const donationId: number = existingDonation.id;
  let movedToNewKID = false;

  if (distribution) {
    const validatedDistribution = validateDistribution(distribution);

    if (!("kid" in validatedDistribution)) {
      throw new Error("Distribution does not have a KID");
    }

    // Check if the existing donation has a fundraiser distribution
    const existingDistribution = await DAO.distributions.getSplitByKID(existingDonation.KID);

    if (existingDistribution?.fundraiserTransactionId) {
      // For fundraiser donations, keep the same KID but update the cause areas
      // Fundraiser KIDs are unique per donation and linked to a specific fundraiser transaction
      await DAO.distributions.updateCauseAreas(
        existingDonation.KID,
        validatedDistribution.causeAreas,
      );
      // The tax unit is on the KID too, and this KID is the donation's alone, so a new tax unit
      // is set on it in place (0 and null both mean none)
      const taxUnitId = validatedDistribution.taxUnitId || null;
      if (taxUnitId !== (existingDistribution.taxUnitId || null)) {
        await DAO.distributions.setDistributionTaxUnit(existingDonation.KID, taxUnitId);
      }
    } else {
      // For non-fundraiser donations, use the existing KID consolidation logic
      const existingBySplitKID = await DAO.distributions.getKIDbySplit(
        validatedDistribution,
        undefined,
        undefined,
        existingDonation.KID,
      );

      // A campaign code follows the donation, on a KID of its own: on a KID that is reused it would
      // count for the other donations too
      const hasCode =
        existingBySplitKID !== existingDonation.KID &&
        (await DAO.donationReferralCodes.donationHasCode(donationId));

      if (existingBySplitKID != null && existingBySplitKID === validatedDistribution.kid) {
        // No change
      } else if (existingBySplitKID != null && !hasCode && !campaignCode) {
        // Use an existing KID for a distribution matching the split
        await DAO.donations.updateKIDById(donationId, existingBySplitKID);
      } else {
        // Create a new KID and distribution
        const newKid = await donationHelpers.createKID();
        await DAO.distributions.add({
          ...validatedDistribution,
          // Overwrite the KID with the new one
          kid: newKid,
        });
        if (hasCode) await DAO.donationReferralCodes.copyToNewKID(donationId, newKid);
        await DAO.donations.updateKIDById(donationId, newKid);
        movedToNewKID = true;
      }
    }

    if (validatedDistribution.donorId !== existingDonation.donorId) {
      console.log("UPDATE DONOR ID");
      await DAO.donations.updateDonorId(donationId, validatedDistribution.donorId);
    }
  }

  // After the move, which finds the donation's campaign codes by its old time
  if (changes.timestamp) await keepCodeAt(existingDonation, changes.timestamp);
  await DAO.donations.update({
    id: donationId,
    ...changes,
  });

  if (campaignCode !== undefined) await setCampaignCode(donationId, campaignCode, movedToNewKID);
}

/**
 * A campaign code only counts for donations made after it was entered (referralCode.ts), so moving
 * a donation's time back could drop its code. Moves the code's time back too, on a KID of the
 * donation's own, since it would count for older donations on a shared one.
 */
async function keepCodeAt(donation: ExistingDonation, timestamp: Date): Promise<void> {
  if (!(await DAO.donationReferralCodes.losesCodeAt(donation.id, timestamp))) return;

  const shared = await DAO.donationReferralCodes.donationSharesKID(donation.id);
  const newKID = shared ? await donationHelpers.createKID() : null;

  const transaction = await DAO.startTransaction();
  try {
    if (newKID) {
      // Shared, so the donation wasn't just moved to a KID of its own: this is still its KID
      await DAO.distributions.copyToNewKID(
        donation.KID,
        newKID,
        donation.distribution.fundraiserTransactionId ?? null,
        transaction,
      );
      await DAO.donationReferralCodes.copyToNewKID(donation.id, newKID, transaction);
      await DAO.donations.updateKIDById(donation.id, newKID, transaction);
    }
    await DAO.donationReferralCodes.moveCodesBackTo(donation.id, timestamp, transaction);
    await DAO.commitTransaction(transaction);
  } catch (ex) {
    await DAO.rollbackTransaction(transaction);
    throw ex;
  }
}

/**
 * Sets or clears a donation's campaign code. The code is stored on the KID, so a donation that
 * shares its KID is moved to another one with the same donor, tax unit and split first; the other
 * donations keep their KID and code. So is one on a KID that can be reused, when a code is set. The
 * only payment on an agreement's KID stays there: the code is the agreement's too.
 */
async function setCampaignCode(
  donationId: number,
  code: string | null,
  /** The donation was just moved to a KID made for it */
  onOwnKID: boolean,
): Promise<void> {
  const { KID, distribution } = await DAO.donations.getByID(donationId);
  const mustMove =
    !onOwnKID &&
    ((await DAO.donationReferralCodes.donationSharesKID(donationId)) ||
      (code !== null && (await DAO.donationReferralCodes.donationIsOnReusableKID(donationId))));

  // Without a code the donation can go on a KID that is reused, but not if it is in a fundraiser
  const reusableKID =
    mustMove && !code && !distribution.fundraiserTransactionId
      ? await DAO.distributions.getKIDbySplit({
          donorId: distribution.donorId,
          taxUnitId: distribution.taxUnitId ?? null,
          causeAreas: distribution.causeAreas,
        })
      : null;
  const newKID = mustMove && !reusableKID ? await donationHelpers.createKID() : null;

  const transaction = await DAO.startTransaction();
  try {
    if (newKID) {
      await DAO.distributions.copyToNewKID(
        KID,
        newKID,
        distribution.fundraiserTransactionId ?? null,
        transaction,
      );
    }
    if (mustMove)
      await DAO.donations.updateKIDById(donationId, (reusableKID ?? newKID)!, transaction);
    if (!reusableKID) {
      await DAO.donationReferralCodes.replaceForDonation(donationId, code, transaction);
    }
    await DAO.commitTransaction(transaction);
  } catch (ex) {
    await DAO.rollbackTransaction(transaction);
    throw ex;
  }
}
