import { describe, it, beforeEach, afterEach, expect, vi, type Mock } from "vitest";
import { DAO } from "../custom_modules/DAO";
import {
  generateGiftcardCode,
  GIFTCARD_CODE_PATTERN,
  giftcardLink,
  normalizeNorwegianMobile,
  renderGiftcardSms,
} from "../custom_modules/giftcards/text";
import * as pending from "../custom_modules/pendingDonationRegistration";
import {
  certificateUrl,
  getGiftcardStatus,
  getGiftForRecipient,
  GIFT_PAGE_DAYS,
  handleGiftcardDonation,
  MAX_SEND_ATTEMPTS,
  registerGiftcard,
  sendDueGiftcardSms,
} from "../custom_modules/giftcards/service";
import type { Giftcard, GiftcardProduct } from "../custom_modules/DAO_modules/giftcards";
import { SmsProviderError } from "../custom_modules/giftcards/sms";
import { giftcardRegisterInput, GIFTCARD_MESSAGE_MAX } from "../trpc/shared/giftcard";
import * as mail from "../custom_modules/mail";

const config = require("../config.js");

const product: GiftcardProduct = {
  id: 1,
  slug: "malaria",
  name: "Beskytt et barn mot malaria",
  organizationId: 7,
  causeAreaId: 1,
  unitPrice: 100,
  unitSingular: "barn",
  unitPlural: "barn",
  minUnits: 1,
  maxUnits: 1000,
  smsTemplate:
    "Kjære {recipientName}!\n\n{senderName}: {units} {unit}.\n\n{message}\n\nLes mer: {link}",
  active: true,
};

const giftcard = (over: Partial<Giftcard> = {}): Giftcard => ({
  id: 10,
  KID: "12345678",
  code: "kxbmtrwpzd",
  productId: 1,
  units: 3,
  amount: 300,
  delivery: "sms",
  recipientName: "Mia",
  senderName: "Ola",
  message: "God jul!",
  recipientPhone: "+4791234567",
  sendAt: new Date("2026-12-24T15:00:00Z"),
  status: "sending",
  paidAt: new Date("2026-12-01T10:00:00Z"),
  sentAt: null,
  sendAttempts: 1,
  smsProviderId: null,
  lastError: null,
  senderNotifiedAt: null,
  created: new Date("2026-12-01T09:55:00Z"),
  ...over,
});

const input = (over: Record<string, unknown> = {}) =>
  giftcardRegisterInput.parse({
    product: "malaria",
    units: 3,
    delivery: "sms",
    recipientName: "Mia",
    senderName: "Ola",
    message: "God jul!",
    recipientPhone: "912 34 567",
    sendAt: "2026-12-24T16:00:00+01:00",
    donor: { email: "buyer@example.com" },
    method: 6,
    ...over,
  });

describe("gift card text", () => {
  it("normalizes Norwegian mobile numbers", () => {
    expect(normalizeNorwegianMobile("912 34 567")).toBe("+4791234567");
    expect(normalizeNorwegianMobile("+47 412 34 567")).toBe("+4741234567");
    expect(normalizeNorwegianMobile("004791234567")).toBe("+4791234567");
    expect(normalizeNorwegianMobile("22 33 44 55")).toBe(null); // landline
    expect(normalizeNorwegianMobile("+4691234567")).toBe(null);
  });

  it("renders the SMS and drops an empty greeting line", () => {
    const values = {
      recipientName: "Mia",
      senderName: "Ola",
      message: "God jul!",
      units: 1,
      unitSingular: "myggnett",
      unitPlural: "myggnett",
      link: "gieffektivt.no/gave/kxbmtrwpzd",
    };
    expect(renderGiftcardSms(product.smsTemplate, values)).toBe(
      "Kjære Mia!\n\nOla: 1 myggnett.\n\nGod jul!\n\nLes mer: gieffektivt.no/gave/kxbmtrwpzd",
    );
    expect(renderGiftcardSms(product.smsTemplate, { ...values, message: null })).toBe(
      "Kjære Mia!\n\nOla: 1 myggnett.\n\nLes mer: gieffektivt.no/gave/kxbmtrwpzd",
    );
  });

  it("makes random lower case consonant codes that match the pattern", () => {
    const codes = new Set(Array.from({ length: 200 }, generateGiftcardCode));
    expect(codes.size).toBe(200);
    for (const code of codes) expect(GIFTCARD_CODE_PATTERN.test(code), code).toBe(true);
    expect(GIFTCARD_CODE_PATTERN.test("KXBMTRWPZD")).toBe(false);
    expect(GIFTCARD_CODE_PATTERN.test("kxbmtrwpza")).toBe(false); // no vowels
    expect(GIFTCARD_CODE_PATTERN.test("kxbmtrwpz2")).toBe(false); // no digits
  });

  it("links to the recipient page without https://", () => {
    expect(giftcardLink("https://gieffektivt.no/", "kxbmtrwpzd")).toBe(
      "gieffektivt.no/gave/kxbmtrwpzd",
    );
    expect(giftcardLink(undefined, "kxbmtrwpzd")).toBe("gieffektivt.no/gave/kxbmtrwpzd");
    expect(giftcardLink("http://localhost:3000", "kxbmtrwpzd")).toBe(
      "http://localhost:3000/gave/kxbmtrwpzd",
    );
  });

  it("counts the greeting limit in characters, not bytes", () => {
    expect(() => input({ message: "ø".repeat(GIFTCARD_MESSAGE_MAX) })).not.toThrow();
    expect(() => input({ message: "a".repeat(GIFTCARD_MESSAGE_MAX + 1) })).toThrow();
  });

  it("requires phone and send time for SMS, not for PDF", () => {
    expect(() => input({ recipientPhone: null })).toThrow();
    expect(() => input({ delivery: "pdf", recipientPhone: null, sendAt: null })).not.toThrow();
  });
});

describe("registerGiftcard", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  let register: Mock;
  let add: Mock;

  beforeEach(() => {
    vi.spyOn(DAO.giftcards, "getProductBySlug").mockResolvedValue(product);
    add = vi.spyOn(DAO.giftcards, "add").mockResolvedValue(1);
    register = vi
      .spyOn(pending, "registerPendingDonation")
      .mockImplementation(async (_body, opts) => {
        await opts!.onNewKID!("87654321", 5);
        return {
          ok: true,
          content: {
            KID: "87654321",
            hasAnsweredReferral: false,
            registrationToken: "token",
            paymentProviderUrl: "https://vipps",
          },
        };
      });
  });
  afterEach(() => vi.restoreAllMocks());

  it("prices on the server and gives 100 % to the product's organization on a new KID", async () => {
    const result = await registerGiftcard(input(), now);
    expect(result).toEqual({
      ok: true,
      content: {
        KID: "87654321",
        amount: 300,
        registrationToken: "token",
        paymentProviderUrl: "https://vipps",
        // The code stored with the gift card, for the certificate before the payment arrives
        code: add.mock.calls[0][0].code,
      },
    });
    expect(add.mock.calls[0][0].code).toMatch(GIFTCARD_CODE_PATTERN);
    const body = register.mock.calls[0][0];
    expect(body.amount).toBe(300);
    expect(body.recurring).toBe(false);
    expect(body.distributionCauseAreas).toEqual([
      {
        id: 1,
        percentageShare: "100",
        standardSplit: false,
        organizations: [{ id: 7, percentageShare: "100" }],
      },
    ]);
    expect(add.mock.calls[0][0]).toMatchObject({
      KID: "87654321",
      units: 3,
      amount: 300,
      recipientPhone: "+4791234567",
    });
    expect(add.mock.calls[0][0].sendAt.toISOString()).toBe("2026-12-24T15:00:00.000Z");
    expect(add.mock.calls[0][0].code).toMatch(GIFTCARD_CODE_PATTERN);
  });

  it("rejects unknown products, bad unit counts, bad phones and bad send times", async () => {
    expect(await registerGiftcard(input({ units: 1001 }), now)).toMatchObject({ ok: false });
    expect(await registerGiftcard(input({ recipientPhone: "22334455" }), now)).toMatchObject({
      ok: false,
    });
    expect(await registerGiftcard(input({ sendAt: "2026-11-01T12:00:00Z" }), now)).toMatchObject({
      ok: false,
    });
    expect(await registerGiftcard(input({ sendAt: "2028-01-01T12:00:00Z" }), now)).toMatchObject({
      ok: false,
    });
    (DAO.giftcards.getProductBySlug as Mock).mockResolvedValue({ ...product, active: false });
    expect(await registerGiftcard(input(), now)).toMatchObject({ ok: false });
    expect(register.mock.calls.length).toBe(0);
  });

  it("sends right away a send time a few minutes in the past", async () => {
    await registerGiftcard(input({ sendAt: "2026-12-01T11:55:00Z" }), now);
    expect(add.mock.calls[0][0].sendAt).toEqual(now);
  });

  it("draws a new code when the random one is taken", async () => {
    const dup = Object.assign(
      new Error("Duplicate entry 'x' for key 'Giftcards.Giftcards_Code_key'"),
      {
        code: "ER_DUP_ENTRY",
      },
    );
    add.mockRejectedValueOnce(dup).mockResolvedValueOnce(2);
    expect((await registerGiftcard(input(), now)).ok).toBe(true);
    expect(add.mock.calls.length).toBe(2);
    expect(add.mock.calls[0][0].code).not.toBe(add.mock.calls[1][0].code);
  });

  it("does not retry other insert errors", async () => {
    add.mockRejectedValue(
      Object.assign(new Error("Duplicate entry for key 'Giftcards_KID_key'"), {
        code: "ER_DUP_ENTRY",
      }),
    );
    await expect(registerGiftcard(input(), now)).rejects.toThrow(/KID/);
    expect(add.mock.calls.length).toBe(1);
  });

  it("stores no phone or send time for a PDF gift card", async () => {
    await registerGiftcard(input({ delivery: "pdf", recipientPhone: null, sendAt: null }), now);
    expect(add.mock.calls[0][0]).toMatchObject({ recipientPhone: null, sendAt: null });
  });
});

describe("sendDueGiftcardSms", () => {
  const now = new Date("2026-12-24T15:01:00Z");
  let send: Mock;
  const provider = () => ({ name: "test", send });

  beforeEach(() => {
    send = vi.fn().mockResolvedValue({ id: "msg-1" });
    vi.spyOn(DAO.giftcards, "getProductByID").mockResolvedValue(product);
    vi.spyOn(DAO.giftcards, "failStaleSending").mockResolvedValue(0);
    vi.spyOn(DAO, "query").mockResolvedValue([[]] as any); // buyer lookup for the "sent" email
  });
  afterEach(() => vi.restoreAllMocks());

  it("sends each claimed gift card once and marks it sent", async () => {
    vi.spyOn(DAO.giftcards, "getDueSmsIDs").mockResolvedValue([10, 11]);
    vi.spyOn(DAO.giftcards, "claimForSending").mockImplementation(async (id) => id === 10);
    vi.spyOn(DAO.giftcards, "getByID").mockResolvedValue(giftcard());
    const markSent = vi.spyOn(DAO.giftcards, "markSent").mockResolvedValue();

    const summary = await sendDueGiftcardSms(now, provider());
    expect(summary).toEqual({
      due: 2,
      sent: 1,
      retrying: 0,
      failed: 0,
      unknown: 0,
      skipped: 1,
      stale: 0,
    });
    expect((DAO.giftcards.claimForSending as Mock).mock.calls[0]).toEqual([10, now]);
    expect(send.mock.calls.length).toBe(1);
    expect(send.mock.calls[0][0]).toBe("+4791234567");
    expect(send.mock.calls[0][1]).toContain("Kjære Mia!");
    expect(send.mock.calls[0][1]).toMatch(/Les mer: \S+\/gave\/kxbmtrwpzd$/);
    expect(markSent.mock.calls[0].slice(0, 2)).toEqual([10, "msg-1"]);
  });

  it("retries a failed send and gives up after the last attempt", async () => {
    vi.spyOn(DAO.giftcards, "getDueSmsIDs").mockResolvedValue([10]);
    vi.spyOn(DAO.giftcards, "claimForSending").mockResolvedValue(true);
    const getByID = vi
      .spyOn(DAO.giftcards, "getByID")
      .mockResolvedValue(giftcard({ sendAttempts: 1 }));
    const markFailed = vi.spyOn(DAO.giftcards, "markSendFailed").mockResolvedValue();
    send.mockRejectedValue(new Error("provider down"));

    expect((await sendDueGiftcardSms(now, provider())).retrying).toBe(1);
    expect(markFailed.mock.lastCall!).toEqual([10, "provider down", false]);

    getByID.mockResolvedValue(giftcard({ sendAttempts: MAX_SEND_ATTEMPTS }));
    expect((await sendDueGiftcardSms(now, provider())).failed).toBe(1);
    expect(markFailed.mock.lastCall![2]).toBe(true);
  });

  it("never retries an SMS that may have gone out", async () => {
    vi.spyOn(DAO.giftcards, "getDueSmsIDs").mockResolvedValue([10]);
    vi.spyOn(DAO.giftcards, "claimForSending").mockResolvedValue(true);
    vi.spyOn(DAO.giftcards, "getByID").mockResolvedValue(giftcard({ sendAttempts: 1 }));
    const markFailed = vi.spyOn(DAO.giftcards, "markSendFailed").mockResolvedValue();
    send.mockRejectedValue(new SmsProviderError("GatewayAPI request failed", null, "unknown"));

    const summary = await sendDueGiftcardSms(now, provider());
    expect(summary).toMatchObject({ unknown: 1, retrying: 0, failed: 0 });
    expect(markFailed.mock.lastCall![1]).toMatch(/^Outcome unknown/);
    expect(markFailed.mock.lastCall![2]).toBe(true);
  });

  it("marks gift cards a crashed run left sending as failed, even when nothing is due", async () => {
    (DAO.giftcards.failStaleSending as Mock).mockResolvedValue(2);
    vi.spyOn(DAO.giftcards, "getDueSmsIDs").mockResolvedValue([]);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendDueGiftcardSms(now, provider())).toMatchObject({ due: 0, stale: 2 });
  });

  it("does not need an SMS provider when nothing is due", async () => {
    vi.spyOn(DAO.giftcards, "getDueSmsIDs").mockResolvedValue([]);
    expect((await sendDueGiftcardSms(now)).due).toBe(0);
  });
});

describe("handleGiftcardDonation", () => {
  afterEach(() => vi.restoreAllMocks());

  it("leaves a cancelled gift card's donation to the standard receipt", async () => {
    vi.spyOn(DAO.giftcards, "getByKID").mockResolvedValue(giftcard({ status: "cancelled" }));
    const markPaid = vi.spyOn(DAO.giftcards, "markPaid").mockResolvedValue(false);
    const donation = {
      id: 1,
      KID: "12345678",
      email: "buyer@example.com",
      donor: "Ola",
      sum: 300,
      timestamp: new Date(),
    };
    expect(await handleGiftcardDonation(donation, null)).toBe(null);
    expect(markPaid).not.toHaveBeenCalled();
  });
  describe("with a gift card receipt template", () => {
    const donation = {
      id: 1,
      KID: "12345678",
      email: "buyer@example.com",
      donor: "Ola",
      sum: 300,
      timestamp: new Date("2026-12-01T10:00:00Z"),
    };
    let templateBefore: string | undefined;
    let sendTemplate: Mock;

    beforeEach(() => {
      templateBefore = config.mailersend_giftcard_receipt_template_id;
      config.mailersend_giftcard_receipt_template_id = "giftcard-receipt";
      vi.spyOn(DAO.giftcards, "getByKID").mockResolvedValue(giftcard({ status: "paid" }));
      vi.spyOn(DAO.giftcards, "markPaid").mockResolvedValue(false);
      vi.spyOn(DAO.giftcards, "getProductByID").mockResolvedValue(product);
      sendTemplate = vi.spyOn(mail, "sendTemplate").mockResolvedValue({ statusCode: 202 } as never);
    });
    afterEach(() => {
      config.mailersend_giftcard_receipt_template_id = templateBefore;
      vi.restoreAllMocks();
    });

    it("sends the standard receipt's fields with the gift card's", async () => {
      const standard = async () => ({ paymentMethod: "Vipps", donorName: "Standard", units: -1 });
      expect(await handleGiftcardDonation(donation, null, standard)).toBe(true);
      const { templateId, personalization } = sendTemplate.mock.lastCall![0];
      expect(templateId).toBe("giftcard-receipt");
      // The gift card's own fields win where both have one
      expect(personalization).toMatchObject({
        paymentMethod: "Vipps",
        donorName: "Ola",
        units: 3,
        recipientName: "Mia",
        isSms: true,
        certificateUrl: certificateUrl("kxbmtrwpzd"),
      });
    });

    it("still sends the receipt when the standard fields can't be read", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const failing = async () => {
        throw new Error("no distribution");
      };
      expect(await handleGiftcardDonation(donation, null, failing)).toBe(true);
      expect(sendTemplate.mock.lastCall![0].personalization.recipientName).toBe("Mia");
    });
  });
});

describe("getGiftForRecipient", () => {
  const now = new Date("2026-12-25T10:00:00Z");
  afterEach(() => vi.restoreAllMocks());

  const lookup = (card: Giftcard | null) => {
    const getByCode = vi.spyOn(DAO.giftcards, "getByCode").mockResolvedValue(card);
    vi.spyOn(DAO.giftcards, "getProductByID").mockResolvedValue(product);
    return getByCode;
  };

  it("returns what the page shows, and nothing about the buyer or price", async () => {
    lookup(giftcard({ status: "sent", sentAt: new Date("2026-12-24T15:00:10Z") }));
    const gift = await getGiftForRecipient("kxbmtrwpzd", now);
    expect(gift).toEqual({
      product: "malaria",
      units: 3,
      unitSingular: "barn",
      unitPlural: "barn",
      recipientName: "Mia",
      senderName: "Ola",
      message: "God jul!",
      givenAt: "2026-12-24T15:00:10.000Z",
    });
  });

  it("shows a gift card whose bank transfer hasn't arrived yet, and hides a cancelled one", async () => {
    const getByCode = lookup(
      giftcard({ status: "pending", paidAt: null, sendAt: null, delivery: "pdf" }),
    );
    const unpaid = await getGiftForRecipient("kxbmtrwpzd", now);
    expect(unpaid?.recipientName).toBe("Mia");
    // Given when it was bought, not on whatever day the page is opened
    expect(unpaid?.givenAt).toBe("2026-12-01T09:55:00.000Z");
    getByCode.mockResolvedValue(giftcard({ status: "cancelled" }));
    expect(await getGiftForRecipient("kxbmtrwpzd", now)).toBe(null);
  });

  it("expires the page after GIFT_PAGE_DAYS", async () => {
    const sentAt = new Date("2026-12-24T15:00:00Z");
    lookup(giftcard({ status: "sent", sentAt }));
    const later = new Date(sentAt.getTime() + (GIFT_PAGE_DAYS + 1) * 24 * 60 * 60 * 1000);
    expect(await getGiftForRecipient("kxbmtrwpzd", later)).toBe(null);
  });

  it("doesn't query the database for codes that can't exist", async () => {
    const getByCode = lookup(null);
    expect(await getGiftForRecipient("KXBMTRWPZD", now)).toBe(null);
    expect(await getGiftForRecipient("' OR 1=1 --", now)).toBe(null);
    expect(getByCode.mock.calls.length).toBe(0);
  });
});

describe("gift certificate links", () => {
  afterEach(() => vi.restoreAllMocks());

  it("links the gift card's own filled-in certificate", () => {
    expect(certificateUrl("kxbmtrwpzd")).toMatch(/\/api\/gavebevis\/kxbmtrwpzd$/);
  });

  it("gives the buyer's thank-you page the code, also before the payment arrives", async () => {
    vi.spyOn(DAO.giftcards, "getProductByID").mockResolvedValue(product);
    const getByKID = vi.spyOn(DAO.giftcards, "getByKID");
    for (const [status, code] of [
      ["pending", "kxbmtrwpzd"],
      ["cancelled", null],
      ["paid", "kxbmtrwpzd"],
      ["sent", "kxbmtrwpzd"],
    ] as const) {
      getByKID.mockResolvedValueOnce(giftcard({ status, delivery: "pdf" }));
      expect((await getGiftcardStatus("12345678"))?.code).toBe(code);
    }
  });
});
