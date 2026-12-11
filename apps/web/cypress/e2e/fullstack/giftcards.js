/**
 * Full-stack gift cards (gavekort): buying one on /gavekort/malaria by bank transfer through the
 * real API (tRPC giftcard.products, giftcard.register, giftcard.registerBankPending) into the
 * database, the filled-in certificate (/api/gavebevis/<code>, Next API route: the gift from the
 * API, the template PDF from Sanity's CDN) and the recipient's page (/gave/<code>, rendered on the
 * server from the API). Vipps isn't configured in the stack, so only bank transfer is bought here;
 * no SMS or e-mail leaves the stack. The products come from prisma/devdata (malaria: 100 kr per
 * child), the page and its texts from Sanity production, so assertions are on what the test
 * entered and the API returned.
 */
import { DateTime } from "luxon";
import { GIFTCARDS, UNKNOWN_GIFTCARD_CODE } from "../../../../../apps/api/prisma/e2e/data.mjs";
import { trpcData, trpcInput, trpcUrl } from "../../support/trpc";

const API = Cypress.expose("E2E_API_ORIGIN");
const PRODUCT = "malaria";
const UNIT_PRICE = 100;
const BANK = 2;
const CODE_PATTERN = /^[bcdfghjkmnpqrstvwxz]{10}$/;

const openGiftcardPage = () => {
  cy.visit({ url: `/gavekort/${PRODUCT}`, headers: { "x-vercel-skip-toolbar": "1" } });
  cy.waitForHydration();
  cy.wait("@products", { timeout: 30000 }).then((interception) => {
    const products = trpcData(interception, "giftcard.products");
    expect(products.find((p) => p.slug === PRODUCT)).to.include({ unitPrice: UNIT_PRICE });
  });
};

const chooseDelivery = (delivery) => {
  cy.get("[data-cy=giftcard-delivery-select]").click();
  cy.get(`[data-cy=giftcard-delivery-select-option-${delivery}]`).click();
  cy.get("[data-cy=giftcard-start]").click();
};

const chooseUnits = (units) => {
  cy.get("[data-cy=giftcard-units-input]").clear().type(String(units));
  cy.get("[data-cy=giftcard-total]").should("contain.text", `${units * UNIT_PRICE} kr`);
  cy.get("[data-cy=giftcard-step-amount] [data-cy=giftcard-next]").click();
};

const writeGreeting = ({ recipientName, message, senderName }) => {
  cy.get("[data-cy=giftcard-recipient-name]").type(recipientName);
  cy.get("[data-cy=giftcard-message]").type(message);
  cy.get("[data-cy=giftcard-sender-name]").type(senderName);
  cy.get("[data-cy=giftcard-step-message] [data-cy=giftcard-next]").click();
};

/** E-mail, bank transfer, submit (the summary step) */
const payByBank = (email) => {
  cy.get("[data-cy=giftcard-email]").type(email);
  cy.get("[data-cy=giftcard-method-bank]").check({ force: true });
  cy.get("[data-cy=giftcard-submit]").click();
};

/** Clicks the calendar's month arrows until `date` (YYYY-MM-DD) is shown, then picks it */
const pickSendDate = (date) => {
  cy.get("[data-cy^=giftcard-day-]")
    .first()
    .invoke("attr", "data-date")
    .then((shown) => {
      const month = date.slice(0, 7);
      if (shown.slice(0, 7) === month) return;
      cy.get(`[aria-label="${shown.slice(0, 7) < month ? "Neste" : "Forrige"} måned"]`).click();
      pickSendDate(date);
    });
  cy.get(`[data-cy=giftcard-day-${date}]`).click().should("have.attr", "aria-pressed", "true");
};

const giftcardRow = (KID) =>
  cy
    .task("queryE2EDb", {
      sql: `SELECT g.Code AS code, p.Slug AS product, g.Units AS units, g.Amount AS amount,
                   g.Delivery AS delivery, g.Recipient_name AS recipientName,
                   g.Sender_name AS senderName, g.Message AS message,
                   g.Recipient_phone AS recipientPhone,
                   DATE_FORMAT(g.Send_at, '%Y-%m-%dT%H:%i:%sZ') AS sendAt, g.Status AS status,
                   d.email
              FROM Giftcards g
              JOIN Giftcard_products p ON p.ID = g.Product_ID
              JOIN Distributions di ON di.KID = g.KID
              JOIN Donors d ON d.ID = di.Donor_ID
             WHERE g.KID = ?`,
      params: [KID],
    })
    .then((rows) => {
      expect(rows, `gift card on KID ${KID}`).to.have.length(1);
      return { ...rows[0], amount: Number(rows[0].amount) };
    });

/** A PDF gift card bought by bank transfer through the API, as the widget does */
const registerGiftcard = (gift) =>
  cy
    .request({
      method: "POST",
      url: `${API}/trpc/giftcard.register`,
      body: {
        product: PRODUCT,
        units: 2,
        delivery: "pdf",
        recipientName: gift.recipientName,
        senderName: gift.senderName,
        message: gift.message,
        donor: { email: `giftcard-e2e-api-${Date.now()}@example.org` },
        method: BANK,
      },
    })
    .then((response) => {
      const { code } = response.body.result.data;
      expect(code).to.match(CODE_PATTERN);
      return code;
    });

describe("Gift cards (full stack)", () => {
  beforeEach(() => {
    cy.task("resetE2EData");
    cy.intercept("GET", trpcUrl("giftcard.products")).as("products");
    cy.intercept("POST", trpcUrl("giftcard.register")).as("register");
    cy.intercept("POST", trpcUrl("giftcard.registerBankPending")).as("bankPending");
  });

  it("buys a PDF gift card by bank transfer and shows the KID, amount and certificate", () => {
    const email = `giftcard-e2e-pdf-${Date.now()}@example.org`;
    const gift = {
      recipientName: "Åse E2E",
      message: "God jul! En gave som varer lenger enn sokker.",
      senderName: "Ørjan E2E",
    };
    const units = 3;
    const amount = units * UNIT_PRICE;

    openGiftcardPage();
    chooseDelivery("pdf");
    chooseUnits(units);
    writeGreeting(gift);
    // A PDF has no delivery step: straight to the summary
    cy.get("[data-cy=giftcard-step-summary]").should("contain.text", `${amount} kr`);
    payByBank(email);

    cy.wait("@register", { timeout: 30000 }).then((interception) => {
      expect(trpcInput(interception, "giftcard.register")).to.deep.equal({
        product: PRODUCT,
        units,
        delivery: "pdf",
        ...gift,
        recipientPhone: null,
        sendAt: null,
        // Without the tax deduction the buyer's name is the sender's
        donor: { email, name: gift.senderName, ssn: null, newsletter: false },
        method: BANK,
        referralCode: null,
      });

      const registered = trpcData(interception, "giftcard.register");
      const { KID, code, registrationToken } = registered;
      expect(KID).to.match(/^\d+$/);
      expect(code).to.match(CODE_PATTERN);
      expect(registered.amount).to.equal(amount);
      expect(registrationToken).to.be.a("string");

      cy.wait("@bankPending").then((pending) => {
        expect(trpcInput(pending, "giftcard.registerBankPending")).to.deep.equal({
          KID,
          registrationToken,
        });
        expect(pending.response.statusCode).to.equal(200);
      });

      cy.get("[data-cy=giftcard-step-bank]").should("be.visible");
      cy.get("[data-cy=giftcard-kid]").should("have.text", KID);
      cy.get("[data-cy=giftcard-bank-details]").should("contain.text", `${amount} kr`);
      // The filled-in certificate right away, before the transfer has arrived
      cy.get("[data-cy=giftcard-certificate-link]").should(
        "have.attr",
        "href",
        `/api/gavebevis/${code}`,
      );

      giftcardRow(KID).should("deep.equal", {
        code,
        product: PRODUCT,
        units,
        amount,
        delivery: "pdf",
        recipientName: gift.recipientName,
        senderName: gift.senderName,
        message: gift.message,
        recipientPhone: null,
        sendAt: null,
        status: "pending",
        email,
      });
    });
  });

  it("buys an SMS gift card with the recipient's mobile and a send time ahead", () => {
    const email = `giftcard-e2e-sms-${Date.now()}@example.org`;
    const gift = { recipientName: "Kari E2E", message: "Til deg 🎄", senderName: "Ola E2E" };
    const units = 5;
    const amount = units * UNIT_PRICE;
    const phone = "912 34 567";
    // Two days ahead (Oslo) at 20:00, as the widget sends it: Oslo time with its offset
    const sendDate = DateTime.now().setZone("Europe/Oslo").plus({ days: 2 }).toISODate();
    const sendAt = DateTime.fromISO(`${sendDate}T20:00`, { zone: "Europe/Oslo" }).toISO({
      suppressMilliseconds: true,
    });

    openGiftcardPage();
    chooseDelivery("sms");
    chooseUnits(units);
    writeGreeting(gift);

    cy.get("[data-cy=giftcard-phone]").type(phone);
    pickSendDate(sendDate);
    cy.get("[data-cy=giftcard-time]").click();
    cy.get('[data-cy="giftcard-time-option-20:00"]').click();
    cy.get("[data-cy=giftcard-step-delivery] [data-cy=giftcard-next]").click();

    const sendAtText = DateTime.fromISO(sendAt)
      .setZone("Europe/Oslo")
      .toFormat("dd.LL.yyyy 'kl.' HH:mm");
    cy.get("[data-cy=giftcard-step-summary]").should("contain.text", sendAtText);
    payByBank(email);

    cy.wait("@register", { timeout: 30000 }).then((interception) => {
      const input = trpcInput(interception, "giftcard.register");
      expect(input).to.deep.include({
        product: PRODUCT,
        units,
        delivery: "sms",
        ...gift,
        // As typed: the API normalizes it (to +47…, below)
        recipientPhone: phone,
        sendAt,
        method: BANK,
      });
      expect(input.sendAt).to.match(/^\d{4}-\d{2}-\d{2}T20:00:00\+0[12]:00$/);
      expect(input.donor).to.include({ email });

      const { KID, code } = trpcData(interception, "giftcard.register");
      expect(code).to.match(CODE_PATTERN);
      cy.wait("@bankPending").its("response.statusCode").should("equal", 200);

      cy.get("[data-cy=giftcard-kid]").should("have.text", KID);
      cy.get("[data-cy=giftcard-bank-details]").should("contain.text", `${amount} kr`);
      cy.get("[data-cy=giftcard-receipt]").should("contain.text", sendAtText);
      // An SMS gift card has no certificate to download
      cy.get("[data-cy=giftcard-certificate-link]").should("not.exist");

      giftcardRow(KID).should("deep.include", {
        code,
        delivery: "sms",
        units,
        amount,
        recipientPhone: "+4791234567",
        sendAt: new Date(sendAt).toISOString().replace(/\.000Z$/, "Z"),
        status: "pending",
        email,
      });
    });
  });

  it("serves the filled-in certificate PDF for a gift card, and 404 for other codes", () => {
    registerGiftcard({
      recipientName: "Pdf Mottaker",
      senderName: "Pdf Giver",
      message: "Hilsen i PDF",
    }).then((code) => {
      cy.request({ url: `/api/gavebevis/${code}`, encoding: "binary" }).then((response) => {
        expect(response.status).to.equal(200);
        expect(response.headers["content-type"]).to.equal("application/pdf");
        expect(response.headers["content-disposition"]).to.match(
          new RegExp(`^attachment; filename="gavebevis-${PRODUCT}\\.pdf"$`),
        );
        expect(response.headers["cache-control"]).to.equal("private, no-store");
        expect(response.body.slice(0, 5)).to.equal("%PDF-");
      });
    });

    // Unknown, cancelled and expired gift cards, and codes that aren't codes
    for (const code of [
      UNKNOWN_GIFTCARD_CODE,
      GIFTCARDS.cancelled.code,
      GIFTCARDS.expired.code,
      "ABC123",
    ]) {
      cy.request({ url: `/api/gavebevis/${code}`, failOnStatusCode: false })
        .its("status")
        .should("equal", 404);
    }
  });

  it("shows the recipient's page with the names and greeting, and 404 for other codes", () => {
    const gift = {
      recipientName: "Mottaker Æsj",
      senderName: "Giver Øy",
      message: "En helt egen hilsen fra e2e",
    };
    registerGiftcard(gift).then((code) => {
      cy.request(`/gave/${code}`).then((response) => {
        expect(response.headers["x-robots-tag"]).to.equal("noindex, nofollow");
        expect(response.headers["cache-control"]).to.equal("private, no-store");
      });

      cy.visit({ url: `/gave/${code}`, headers: { "x-vercel-skip-toolbar": "1" } });
      cy.waitForHydration();
      cy.get("[data-cy=gift-to]").should("have.text", `Til ${gift.recipientName}`);
      cy.get("[data-cy=gift-from]").should("have.text", `Fra ${gift.senderName}`);
      cy.get("[data-cy=gift-message]").should("not.exist");

      cy.get('button[aria-label="Åpne gaven"]').click();
      cy.get("[data-cy=gift-card]")
        .should("contain.text", `Kjære ${gift.recipientName},`)
        .and("contain.text", `Hilsen ${gift.senderName}`);
      cy.get("[data-cy=gift-message]").should("have.text", gift.message);
    });

    for (const code of [
      UNKNOWN_GIFTCARD_CODE,
      GIFTCARDS.cancelled.code,
      GIFTCARDS.expired.code,
      "ABC123",
    ]) {
      cy.request({ url: `/gave/${code}`, failOnStatusCode: false })
        .its("status")
        .should("equal", 404);
    }
  });
});
