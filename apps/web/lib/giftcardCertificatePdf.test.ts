import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PDFDict, PDFDocument, PDFName, PDFString } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import {
  CERTIFICATE_FIELDS,
  drawableText,
  fillGiftCertificate,
  fitFontSize,
} from "./giftcardCertificatePdf";

const FONT = readFileSync(path.join(__dirname, "fonts/ESKlarheitGrotesk-Regular.ttf"));

/** A one-page template with the certificate's fields, like the ones in Sanity */
const template = async (withFields = true) => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  if (withFields) {
    const form = pdf.getForm();
    const add = (name: string, y: number, height = 17, multiline = false) => {
      const field = form.createTextField(name);
      if (multiline) field.enableMultiline();
      field.addToPage(page, { x: 91, y, width: 300, height, borderWidth: 0 });
      field.setFontSize(12);
    };
    add(CERTIFICATE_FIELDS.units, 420);
    add(CERTIFICATE_FIELDS.recipient, 380);
    add(CERTIFICATE_FIELDS.message, 290, 75, true);
    add(CERTIFICATE_FIELDS.sender, 260);
    add(CERTIFICATE_FIELDS.link, 46);
    add(CERTIFICATE_FIELDS.qr, 40, 62);
  }
  return pdf.save();
};

const gift = {
  units: 12,
  recipientName: "Kari Nordmann",
  senderName: "Ola",
  message: "God jul, Kari! ❤️ Takk for i år 🎄",
  link: "gieffektivt.no/gave/kxbmtrwpzd",
};

describe("fillGiftCertificate", () => {
  it("fills in the names and greeting as fields the buyer can still edit", async () => {
    const pdf = await PDFDocument.load(await fillGiftCertificate(await template(), gift, FONT));
    const form = pdf.getForm();
    expect(form.getTextField(CERTIFICATE_FIELDS.recipient).getText()).toBe("Kari Nordmann");
    expect(form.getTextField(CERTIFICATE_FIELDS.sender).getText()).toBe("Ola");
    // Emoji left out: the font has no glyphs for them
    expect(form.getTextField(CERTIFICATE_FIELDS.message).getText()).toBe(
      "God jul, Kari! Takk for i år",
    );
    expect(form.getTextField(CERTIFICATE_FIELDS.recipient).isReadOnly()).toBe(false);
  });

  it("draws the number, link and QR code into the page, so they can't be changed", async () => {
    const pdf = await PDFDocument.load(await fillGiftCertificate(await template(), gift, FONT));
    const names = pdf
      .getForm()
      .getFields()
      .map((f) => f.getName());
    for (const fixed of [CERTIFICATE_FIELDS.units, CERTIFICATE_FIELDS.link, CERTIFICATE_FIELDS.qr])
      expect(names).not.toContain(fixed);
    // The link and the QR code both open the recipient's page
    const uris = pdf
      .getPage(0)
      .node.Annots()!
      .asArray()
      .map((ref) => pdf.context.lookup(ref, PDFDict))
      .filter((annot) => annot.get(PDFName.of("Subtype")) === PDFName.of("Link"))
      .map((annot) => annot.lookup(PDFName.of("A"), PDFDict).lookup(PDFName.of("URI"), PDFString))
      .map((uri) => uri.decodeText());
    expect(uris).toEqual([
      "https://gieffektivt.no/gave/kxbmtrwpzd",
      "https://gieffektivt.no/gave/kxbmtrwpzd",
    ]);
  });

  it("serves a PDF without the fields unchanged, as the blank certificate", async () => {
    const blank = await template(false);
    expect(await fillGiftCertificate(blank, gift, FONT)).toBe(blank);
  });
});

describe("text helpers", async () => {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(FONT, { subset: false });

  it("keeps Norwegian letters and line breaks, and leaves out what the font can't draw", () => {
    expect(drawableText("Kjære Åse 🎁\nhilsen Ørjan", font)).toBe("Kjære Åse\nhilsen Ørjan");
  });

  it("keeps the body size when the greeting fits, and shrinks a long one", () => {
    const box = { x: 0, y: 0, width: 400, height: 75 };
    expect(fitFontSize("God jul!", font, box, 12)).toBe(12);
    expect(fitFontSize("Lang hilsen ".repeat(60), font, box, 12)).toBeLessThan(12);
  });
});
