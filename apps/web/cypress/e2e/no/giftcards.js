import { trpcInput, trpcUrl } from "../../support/trpc";
import products from "../../fixtures/no/giftcard_products.json";
import bankRegistration from "../../fixtures/no/giftcard_register_bank.json";
import vippsRegistration from "../../fixtures/no/giftcard_register_vipps.json";

/**
 * The gift card purchase widget (GiftcardWidget) on /gavekort/<product>. Runs against PR previews
 * and production, so every gift card call is stubbed: the price and limits come from
 * giftcard_products.json, registrations from giftcard_register_*.json, and nothing reaches the
 * API or Vipps. Texts are Sanity's, so the tests only rely on data-cy hooks, the API fixtures and
 * the widget's own messages.
 *
 * The browser's clock is fixed (Date only) at 20 December 2026, 21:30 in Oslo, so the default
 * send date (Christmas Eve 16:00) and "today" in the calendar are known.
 */

const PAGE = "/gavekort/malaria";
const product = products.find((p) => p.slug === "malaria");
const NOW = Date.UTC(2026, 11, 20, 20, 30); // 21:30 in Oslo
const TODAY = "2026-12-20";
const CHRISTMAS_EVE = "2026-12-24";
const VIPPS = 6;
const BANK = 2;

/** "1 100 kr" as Intl formats it (non-breaking spaces) → plain spaces */
const plain = (text) => text.replace(/\s+/g, " ").trim();

/** An amount as the widget shows it, with plain spaces ("1 100 kr") */
const kr = (amount) =>
  plain(
    `${new Intl.NumberFormat("nb-NO", {
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount)} kr`,
  );

/** The current step's element: the step being left lingers (inert) while it fades out */
const current = (dataCy) => cy.get(`[data-cy="${dataCy}"]:not([inert] *)`);

const visitGiftcard = (path = PAGE) => {
  cy.clock(NOW, ["Date"]);
  cy.visit({ url: path, headers: { "x-vercel-skip-toolbar": "1" } });
  // The products load once React has hydrated; the first visit to a dev server compiles the page
  cy.wait("@products", { timeout: 60000 });
  cy.get("[data-cy=giftcard-widget]").should("be.visible");
};

const stubProducts = (data = products) =>
  cy.interceptTrpc("giftcard.products", data).as("products");

/** Fails the test if the widget registers anything (validation tests) */
const forbidRegister = () => {
  cy.intercept({ url: trpcUrl("giftcard.register") }, () => {
    throw new Error("giftcard.register should not be called");
  });
};

const chooseDelivery = (delivery) => {
  current("giftcard-delivery-select").click();
  current(`giftcard-delivery-select-option-${delivery}`).click();
  current("giftcard-delivery-select").should("have.attr", "aria-expanded", "false");
};

const start = () => {
  current("giftcard-start").should("be.enabled").click();
  current("giftcard-step-amount").should("be.visible");
};

const next = () => current("giftcard-next").click();

const setUnits = (units) => {
  current("giftcard-units-input").clear().type(String(units));
};

const fillMessage = ({ recipientName, message, senderName }) => {
  current("giftcard-recipient-name").type(recipientName);
  if (message) current("giftcard-message").type(message, { delay: 0 });
  current("giftcard-sender-name").type(senderName);
};

const chooseTime = (time) => {
  current("giftcard-time").click();
  current(`giftcard-time-option-${time}`).click();
};

const chooseMethod = (method) => {
  current(`giftcard-method-${method}`).check({ force: true });
};

/** Ticks the privacy policy box, when the payment configuration has one */
const acceptPrivacyIfAsked = () => {
  cy.get("body").then(($body) => {
    if ($body.find("[data-cy=giftcard-privacy]").not("[inert] *").length > 0) {
      current("giftcard-privacy").click();
    }
  });
};

/** SMS or PDF through to the summary step with 5 units */
const goToSummary = ({ delivery, phone = "+47 412 34 567", day, time }) => {
  chooseDelivery(delivery);
  start();
  setUnits(5);
  next();
  fillMessage({ recipientName: "Ada", message: "God jul! 🎄", senderName: "Bjørn" });
  next();
  if (delivery === "sms") {
    current("giftcard-step-delivery").should("be.visible");
    current("giftcard-phone").type(phone);
    if (day) current(`giftcard-day-${day}`).click();
    if (time) chooseTime(time);
    next();
  }
  current("giftcard-step-summary").should("be.visible");
};

describe("Gift card widget", () => {
  beforeEach(() => {
    stubProducts();
  });

  it("shows the API's price and limits, and the total follows the number of units", () => {
    visitGiftcard();
    start();

    current("giftcard-units-input")
      .should("have.attr", "min", String(product.minUnits))
      .and("have.attr", "max", String(product.maxUnits));

    // The presets come from Sanity: each one sets the units and the total from the API's price
    cy.get("[data-cy^=giftcard-preset-]").should("have.length.at.least", 1);
    cy.get("[data-cy^=giftcard-preset-]").each(($preset) => {
      const units = Number($preset.attr("data-cy").replace("giftcard-preset-", ""));
      cy.wrap($preset).click();
      current("giftcard-units-input").should("have.value", String(units));
      current("giftcard-total").should(($total) => {
        expect(plain($total.text())).to.contain(kr(units * product.unitPrice));
      });
    });

    setUnits(4);
    current("giftcard-total").should(($total) => expect(plain($total.text())).to.contain("220 kr"));
    setUnits(20);
    current("giftcard-total").should(($total) =>
      expect(plain($total.text())).to.contain("1 100 kr"),
    );

    // Outside the API's limits
    setUnits(product.minUnits - 1);
    next();
    current("giftcard-error-units").should(
      "have.text",
      `Velg mellom ${product.minUnits} og ${product.maxUnits}`,
    );
    current("giftcard-step-amount").should("be.visible");
    setUnits(product.maxUnits + 1);
    current("giftcard-error-units").should("not.exist");
    next();
    current("giftcard-error-units").should("exist");
    current("giftcard-units-input").clear();
    next();
    current("giftcard-error-units").should("exist");

    setUnits(3);
    next();
    current("giftcard-step-message").should("be.visible");
  });

  it("shows each product page's own price from the API", () => {
    products.forEach(({ slug, unitPrice }) => {
      const path = `/gavekort/${slug}`;
      cy.request({ url: path, failOnStatusCode: false }).then(({ status }) => {
        // Only malaria is in the dev dataset; deployments must have every product page
        if (status === 404 && /localhost|127\.0\.0\.1/.test(Cypress.config("baseUrl"))) {
          cy.log(`${path} is not in this dataset`);
          return;
        }
        expect(status, path).to.equal(200);
        visitGiftcard(path);
        chooseDelivery("pdf");
        start();
        setUnits(3);
        current("giftcard-total").should(($total) =>
          expect(plain($total.text())).to.contain(kr(3 * unitPrice)),
        );
      });
    });
  });

  it("shows the gift card as unavailable when the API doesn't offer it", () => {
    stubProducts(products.filter((p) => p.slug !== "malaria"));
    visitGiftcard();
    current("giftcard-unavailable").should("be.visible");
    current("giftcard-start").should("be.disabled");
  });

  it("shows the gift card as unavailable when the products can't be loaded", () => {
    cy.interceptTrpcError("giftcard.products").as("products");
    visitGiftcard();
    current("giftcard-unavailable").should("be.visible");
    current("giftcard-start").should("be.disabled");
  });

  it("validates the names, the greeting, the phone number and the send time", () => {
    forbidRegister();
    visitGiftcard();
    chooseDelivery("sms");
    start();
    setUnits(5);
    next();

    // Names
    current("giftcard-step-message").should("be.visible");
    next();
    current("giftcard-error-recipientName").should("be.visible");
    current("giftcard-error-senderName").should("be.visible");
    current("giftcard-recipient-name").type("   ");
    next();
    current("giftcard-error-recipientName").should("be.visible");
    current("giftcard-recipient-name").clear().type("Ada");
    current("giftcard-error-recipientName").should("not.exist");
    next();
    current("giftcard-error-senderName").should("be.visible");
    current("giftcard-step-message").should("be.visible");

    // The greeting stops at 300 characters (an emoji counts as one)
    current("giftcard-message").type(`🎄${"a".repeat(305)}`, { delay: 0 });
    current("giftcard-message").should(($message) => {
      expect(Array.from($message.val())).to.have.length(300);
      expect($message.val().startsWith("🎄")).to.equal(true);
    });
    current("giftcard-message-count").should("not.be.empty");
    current("giftcard-sender-name").type("Bjørn");
    next();

    // Phone: a Norwegian mobile number
    current("giftcard-step-delivery").should("be.visible");
    next();
    current("giftcard-error-recipientPhone").should("be.visible");
    ["12345678", "+46 412 34 567", "4123456", "412345678"].forEach((phone) => {
      current("giftcard-phone").clear().type(phone);
      next();
      current("giftcard-error-recipientPhone").should("be.visible");
    });
    current("giftcard-phone").clear().type("0047 912-34-567");
    current("giftcard-error-recipientPhone").should("not.exist");

    // Send time: Christmas Eve 16:00 by default; days before today can't be picked, and today
    // at a time already past is refused
    current(`giftcard-day-${CHRISTMAS_EVE}`).should("have.attr", "aria-pressed", "true");
    current("giftcard-time").should("contain", "16:00");
    current("giftcard-day-2026-12-19").should("be.disabled");
    current(`giftcard-day-${TODAY}`).should("be.enabled").click();
    chooseTime("08:00");
    next();
    current("giftcard-error-sendAt").should("have.text", "Velg et tidspunkt fram i tid");
    current("giftcard-step-delivery").should("be.visible");
    chooseTime("22:00");
    current("giftcard-error-sendAt").should("not.exist");
    next();

    current("giftcard-step-summary").should("be.visible");
    current("giftcard-summary").should(($summary) =>
      expect(plain($summary.text())).to.contain("20.12.2026 kl. 22:00"),
    );
  });

  it("requires a valid e-mail (and the privacy policy when it has a checkbox)", () => {
    forbidRegister();
    visitGiftcard();
    goToSummary({ delivery: "pdf" });

    current("giftcard-submit").click();
    current("giftcard-error-email").should("have.text", "Skriv inn e-postadressen din");
    current("giftcard-email").type("ada@");
    current("giftcard-error-email").should("not.exist");
    current("giftcard-submit").click();
    current("giftcard-error-email").should("be.visible");
    current("giftcard-email").clear().type("ada@example.com");
    current("giftcard-error-email").should("not.exist");

    cy.get("body").then(($body) => {
      const checkbox = $body.find("[data-cy=giftcard-privacy]").not("[inert] *");
      if (checkbox.length === 0) {
        // Only a line with the link: nothing to accept
        current("giftcard-privacy-text").find("a").should("have.attr", "href");
        return;
      }
      current("giftcard-submit").click();
      current("giftcard-error-privacy").should("be.visible");
      current("giftcard-privacy").click();
      current("giftcard-error-privacy").should("not.exist");
    });
  });

  it("asks for the phone and send time only for SMS", () => {
    visitGiftcard();

    // PDF: amount → message → summary (three steps)
    chooseDelivery("pdf");
    start();
    current("giftcard-widget")
      .find("ol[aria-label]")
      .should("have.attr", "aria-label", "Steg 1 av 3");
    setUnits(5);
    next();
    fillMessage({ recipientName: "Ada", senderName: "Bjørn" });
    next();
    current("giftcard-step-summary").should("be.visible");
    cy.get("[data-cy=giftcard-phone]").should("not.exist");
    cy.get("[data-cy=giftcard-time]").should("not.exist");
    current("giftcard-summary").should(($summary) =>
      expect(plain($summary.text())).not.to.contain(" kl. "),
    );

    // Back to the start and over to SMS: the delivery step comes in between
    current("giftcard-back").click();
    current("giftcard-step-message").should("be.visible");
    current("giftcard-back").click();
    current("giftcard-step-amount").should("be.visible");
    current("giftcard-back").click();
    current("giftcard-step-product").should("be.visible");
    chooseDelivery("sms");
    start();
    current("giftcard-widget")
      .find("ol[aria-label]")
      .should("have.attr", "aria-label", "Steg 1 av 4");
    next();
    // The names were kept
    current("giftcard-recipient-name").should("have.value", "Ada");
    next();
    current("giftcard-step-delivery").should("be.visible");
    current("giftcard-phone").should("be.visible");
    current("giftcard-time").should("be.visible");
    current("giftcard-back").click();
    current("giftcard-back").click();
    current("giftcard-back").click();
    chooseDelivery("pdf");
    start();
    next();
    next();
    current("giftcard-step-summary").should("be.visible");
    cy.get("[data-cy=giftcard-phone]").should("not.exist");
  });

  it("registers an SMS gift card paid by bank transfer and shows the payment details", () => {
    // Slow enough to see the spinner
    cy.intercept("POST", trpcUrl("giftcard.register"), (req) => {
      req.reply({ statusCode: 200, body: { result: { data: bankRegistration } }, delay: 1500 });
    }).as("register");
    cy.interceptTrpc("giftcard.registerBankPending", true).as("bankPending");

    visitGiftcard();
    goToSummary({ delivery: "sms", phone: "+47 412 34 567", day: "2026-12-23", time: "18:30" });
    current("giftcard-summary").should(($summary) => {
      const text = plain($summary.text());
      expect(text).to.contain("275 kr");
      expect(text).to.contain("23.12.2026 kl. 18:30");
    });

    current("giftcard-email").type(" ada@example.com ");
    chooseMethod("bank");
    acceptPrivacyIfAsked();
    current("giftcard-submit").click();

    current("giftcard-submit")
      .should("be.disabled")
      .and("have.attr", "aria-busy", "true")
      .find("span[aria-hidden]")
      .should("exist");

    cy.wait("@register").then((interception) => {
      const input = trpcInput(interception, "giftcard.register");
      expect(input).to.deep.equal({
        product: "malaria",
        units: 5,
        delivery: "sms",
        recipientName: "Ada",
        senderName: "Bjørn",
        message: "God jul! 🎄",
        // As typed: the API normalises it (normalizeNorwegianMobile) to +4741234567
        recipientPhone: "+47 412 34 567",
        sendAt: "2026-12-23T18:30:00+01:00",
        donor: {
          email: "ada@example.com",
          name: "Bjørn",
          ssn: null,
          newsletter: false,
        },
        method: BANK,
        referralCode: null,
      });
    });
    cy.wait("@bankPending").then((interception) => {
      expect(trpcInput(interception, "giftcard.registerBankPending")).to.deep.equal({
        KID: bankRegistration.KID,
        registrationToken: bankRegistration.registrationToken,
      });
    });

    current("giftcard-step-bank").should("be.visible");
    current("giftcard-account-number").invoke("text").should("match", /\d{4}/);
    current("giftcard-kid").should("have.text", bankRegistration.KID);
    current("giftcard-bank-amount").should(($amount) =>
      expect(plain($amount.text())).to.equal(kr(bankRegistration.amount)),
    );
    // No way back to the form once registered
    current("giftcard-back").should("not.exist");
    current("giftcard-receipt").should(($receipt) =>
      expect(plain($receipt.text())).to.contain("23.12.2026 kl. 18:30"),
    );
    // An SMS has no certificate to download
    cy.get("[data-cy=giftcard-certificate-link]").should("not.exist");

    cy.window().then((win) => {
      expect(
        JSON.parse(win.sessionStorage.getItem(`giftcard:${bankRegistration.KID}`)),
      ).to.deep.equal({
        registrationToken: bankRegistration.registrationToken,
        product: "malaria",
      });
    });
  });

  it("registers a PDF gift card paid by bank transfer and links to its certificate", () => {
    cy.interceptTrpc("giftcard.register", bankRegistration).as("register");
    cy.interceptTrpc("giftcard.registerBankPending", true).as("bankPending");

    visitGiftcard();
    goToSummary({ delivery: "pdf" });
    current("giftcard-email").type("ada@example.com");
    chooseMethod("bank");
    acceptPrivacyIfAsked();
    current("giftcard-submit").click();

    cy.wait("@register").then((interception) => {
      const input = trpcInput(interception, "giftcard.register");
      expect(input).to.include({ product: "malaria", units: 5, delivery: "pdf", method: BANK });
      expect(input.recipientPhone).to.equal(null);
      expect(input.sendAt).to.equal(null);
    });
    cy.wait("@bankPending");

    current("giftcard-step-bank").should("be.visible");
    current("giftcard-kid").should("have.text", bankRegistration.KID);
    current("giftcard-bank-amount").should(($amount) =>
      expect(plain($amount.text())).to.equal(kr(bankRegistration.amount)),
    );
    // Not clicked: that would make the PDF on the API
    current("giftcard-certificate-link")
      .should("have.attr", "href", `/api/gavebevis/${bankRegistration.code}`)
      .and("contain", "Last ned gavebeviset");
  });

  it("registers a Vipps purchase and sends the buyer to Vipps", () => {
    cy.interceptTrpc("giftcard.register", vippsRegistration).as("register");
    cy.intercept({ url: trpcUrl("giftcard.registerBankPending") }, () => {
      throw new Error("giftcard.registerBankPending is only for bank transfers");
    });
    // The payment link from the fixture, answered here: never Vipps itself
    cy.intercept("GET", `${new URL(vippsRegistration.paymentProviderUrl).origin}/**`, {
      statusCode: 200,
      headers: { "content-type": "text/html" },
      body: "<!doctype html><title>Vipps (stub)</title><p>Vipps (stub)</p>",
    }).as("vipps");

    visitGiftcard();
    goToSummary({ delivery: "sms" });
    current("giftcard-email").type("ada@example.com");
    chooseMethod("vipps");
    acceptPrivacyIfAsked();
    current("giftcard-submit").click();

    cy.wait("@register").then((interception) => {
      const input = trpcInput(interception, "giftcard.register");
      expect(input).to.include({ product: "malaria", units: 5, delivery: "sms", method: VIPPS });
      expect(input.sendAt).to.equal(`${CHRISTMAS_EVE}T16:00:00+01:00`);
    });
    cy.wait("@vipps").its("request.url").should("equal", vippsRegistration.paymentProviderUrl);
  });

  it("sends the buyer back to the phone number when the API refuses it", () => {
    cy.interceptTrpcError("giftcard.register", {
      code: "BAD_REQUEST",
      httpStatus: 400,
      message: "Invalid phone number",
    }).as("register");

    visitGiftcard();
    goToSummary({ delivery: "sms" });
    current("giftcard-email").type("ada@example.com");
    chooseMethod("bank");
    acceptPrivacyIfAsked();
    current("giftcard-submit").click();

    cy.wait("@register");
    current("giftcard-step-delivery").should("be.visible");
    current("giftcard-error-recipientPhone").should("be.visible");
  });

  it("shows an error and lets the buyer try again when the registration fails", () => {
    cy.interceptTrpcError("giftcard.register").as("register");

    visitGiftcard();
    goToSummary({ delivery: "pdf" });
    current("giftcard-email").type("ada@example.com");
    chooseMethod("bank");
    acceptPrivacyIfAsked();
    current("giftcard-submit").click();

    cy.wait("@register");
    current("giftcard-submit-error").should("be.visible");
    current("giftcard-submit").should("be.enabled").and("not.have.attr", "aria-busy");
    current("giftcard-step-summary").should("be.visible");
  });
});
