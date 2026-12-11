import { recordPlausibleEvents } from "../../support/plausible";

/**
 * The Plausible funnels "Donation widget - Single donation" and "Donation widget - Agreement"
 * count a conversion only when one visitor sends every step's event, in order:
 *
 *   OpenDonationWidget → SubmitDonationPane → SubmitDonorPane → CompletedDonation / StartedAgreement
 *
 * The widget rewrite (July 2026) dropped SubmitDonationPane and both funnels showed 0% for
 * months without anything failing. These tests fail instead if a step's event goes missing or
 * is renamed. If the funnels are changed in Plausible on purpose, change the names here too.
 *
 * The donor is not anonymous here: anonymous donors skip SubmitDonorPane (DonorPane).
 */
const SINGLE_DONATION_FUNNEL = [
  "OpenDonationWidget",
  "SubmitDonationPane",
  "SubmitDonorPane",
  "CompletedDonation",
];
const AGREEMENT_FUNNEL_IN_WIDGET = ["OpenDonationWidget", "SubmitDonationPane", "SubmitDonorPane"];

const visitRecording = (url) =>
  cy.visit({
    url,
    headers: { "x-vercel-skip-toolbar": "1" },
    onBeforeLoad: recordPlausibleEvents,
  });

const stubRegisterDonation = () => {
  cy.interceptTrpc("widget.registerDonation", {
    KID: "87397824",
    donorID: 1464,
    hasAnsweredReferral: false,
    paymentProviderUrl: "",
  }).as("registerDonation");
};

const fillDonor = () => {
  cy.get("[data-cy=name-input]").type("Donor Name");
  cy.get("[data-cy=email-input]").type("donor@email.com");
};

/** What the API puts in the thank-you page's `plausible` parameter (custom_modules/plausible.ts). */
const trackingParam = (data) => btoa(JSON.stringify(data));

describe("Plausible donation funnels", () => {
  describe("in the donation widget", () => {
    // cause_areas.json has one active cause area, like the live site: SingleCauseAreaPane
    beforeEach(() => {
      cy.fixture("cause_areas").then((causeAreas) => {
        cy.interceptCauseAreas(causeAreas).as("getCauseAreas");
      });
      cy.fixture("referrals").then((referrals) => {
        cy.interceptTrpc("widget.referralTypes", referrals).as("getReferrals");
      });
      visitRecording("/");
      cy.openWidgetPane();
      cy.wait("@getCauseAreas");
    });

    it("sends every step of the single donation funnel for a bank transfer", () => {
      cy.pickSingleDonation();
      cy.get("[data-cy^=donation-sum-input]").type("500");
      cy.nextWidgetPane();

      fillDonor();
      stubRegisterDonation();
      cy.interceptTrpc("widget.registerBankPending", true).as("bankPending");
      cy.get("[data-cy=payment-method-bank]").click({ force: true });
      cy.nextWidgetPane();
      cy.wait("@registerDonation");

      cy.get("[data-cy=bank-completed-button]").click();

      cy.plausibleEventsInOrder(SINGLE_DONATION_FUNNEL).then((events) => {
        const amountStep = events.find((e) => e.name === "SubmitDonationPane");
        expect(amountStep.props).to.include({ recurring: 0, sum: 500 });
        const completed = events.find((e) => e.name === "CompletedDonation");
        expect(completed.revenue).to.deep.equal({ currency: "NOK", amount: 500 });
      });
    });

    it("sends the agreement funnel's widget steps for AvtaleGiro", () => {
      cy.pickRecurringDonation();
      cy.get("[data-cy^=donation-sum-input]").type("300");
      cy.nextWidgetPane();

      fillDonor();
      stubRegisterDonation();
      cy.get("[data-cy=payment-method-avtalegiro]").click({ force: true });
      cy.nextWidgetPane();
      cy.wait("@registerDonation");

      cy.plausibleEventsInOrder([...AGREEMENT_FUNNEL_IN_WIDGET, "SelectAvtaleGiro"]).then(
        (events) => {
          const amountStep = events.find((e) => e.name === "SubmitDonationPane");
          expect(amountStep.props).to.include({ recurring: 1, sum: 300 });
        },
      );
    });
  });

  it("sends SubmitDonationPane from the multi-cause-area amount step", () => {
    cy.fixture("cause_areas_multiple").then((causeAreas) => {
      cy.interceptCauseAreas(causeAreas).as("getCauseAreas");
    });
    cy.fixture("referrals").then((referrals) => {
      cy.interceptTrpc("widget.referralTypes", referrals).as("getReferrals");
    });
    visitRecording("/");
    cy.openWidgetPane();
    cy.wait("@getCauseAreas");

    cy.get('[data-cy="cause-area-1"]').click();
    cy.get('[data-cy^="donation-sum-input-"]').type("400");
    cy.nextWidgetPane();

    cy.plausibleEventsInOrder(["OpenDonationWidget", "SubmitDonationPane"]).then((events) => {
      const amountStep = events.find((e) => e.name === "SubmitDonationPane");
      expect(amountStep.props).to.include({ sum: 400, shareType: "1-true" });
    });
  });

  describe("on the thank-you pages the payment providers return to", () => {
    // These pages' PlausibleRevenueTracker blocks (Sanity) send the funnels' last step
    it("sends CompletedDonation on /donasjon-mottatt", () => {
      const param = trackingParam({
        revenue: "500",
        method: "vipps",
        recurring: false,
        kid: "87397824",
      });
      visitRecording(`/donasjon-mottatt?plausible=${encodeURIComponent(param)}`);
      cy.plausibleEventsInOrder(["CompletedDonation"]).then((events) => {
        const completed = events.find((e) => e.name === "CompletedDonation");
        expect(completed.revenue).to.deep.equal({ currency: "NOK", amount: 500 });
      });
    });

    it("sends StartedAgreement on /opprettet", () => {
      const param = trackingParam({
        revenue: "300",
        method: "avtalegiro",
        recurring: true,
        kid: "87397824",
      });
      visitRecording(`/opprettet?plausible=${encodeURIComponent(param)}`);
      cy.plausibleEventsInOrder(["StartedAgreement"]).then((events) => {
        const started = events.find((e) => e.name === "StartedAgreement");
        expect(started.revenue).to.deep.equal({ currency: "NOK", amount: 300 });
      });
    });
  });
});
