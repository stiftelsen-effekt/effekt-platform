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
  fitLineFontSize,
} from "./giftcardCertificatePdf";

const FONT = readFileSync(path.join(__dirname, "fonts/ESKlarheitGrotesk-Regular.ttf"));

/** A one-page template with the certificate's fields, like the ones in Sanity */
const template = async (withFields = true, unitsLineTooltip?: string) => {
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
    if (unitsLineTooltip !== undefined) {
      add(CERTIFICATE_FIELDS.unitsLine, 440);
      form
        .getTextField(CERTIFICATE_FIELDS.unitsLine)
        .acroField.dict.set(PDFName.of("TU"), PDFString.of(unitsLineTooltip));
    }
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

  it("sets the number into its sentence and removes the number fields", async () => {
    const line = JSON.stringify({
      before: "Med denne gaven blir",
      after: "barn beskyttet.",
      x: 91,
      baseline: 445,
      size: 12,
    });
    const pdf = await PDFDocument.load(
      await fillGiftCertificate(await template(true, line), gift, FONT),
    );
    const names = pdf
      .getForm()
      .getFields()
      .map((f) => f.getName());
    expect(names).not.toContain(CERTIFICATE_FIELDS.unitsLine);
    expect(names).not.toContain(CERTIFICATE_FIELDS.units);
  });

  it("falls back to the number on its blank when the sentence data is broken", async () => {
    for (const broken of ["not json", JSON.stringify({ x: 91, baseline: 445 })]) {
      const pdf = await PDFDocument.load(
        await fillGiftCertificate(await template(true, broken), gift, FONT),
      );
      expect(
        pdf
          .getForm()
          .getFields()
          .map((f) => f.getName()),
      ).not.toContain(CERTIFICATE_FIELDS.units);
    }
  });

  it("fills in names and greetings longer than a template's length limit", async () => {
    const bytes = await template();
    const doc = await PDFDocument.load(bytes);
    doc.getForm().getTextField(CERTIFICATE_FIELDS.recipient).setMaxLength(5);
    const limited = await doc.save();
    const pdf = await PDFDocument.load(await fillGiftCertificate(limited, gift, FONT));
    expect(pdf.getForm().getTextField(CERTIFICATE_FIELDS.recipient).getText()).toBe(
      "Kari Nordmann",
    );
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
    // A word that can't be broken (a link) must fit across too
    expect(fitFontSize(`Se ${"x".repeat(120)}`, font, box, 12)).toBeLessThan(12);
  });

  it("shrinks a long name to fit its line, and keeps a short one at the body size", () => {
    const box = { x: 0, y: 0, width: 370, height: 15 };
    expect(fitLineFontSize("Kari", font, box, 12)).toBe(12);
    const long = "Kari-Elisabeth Margrethe Nordmann-Østerbø von Hagen af Trondhjem og Bergen";
    const size = fitLineFontSize(long, font, box, 12);
    expect(size).toBeLessThan(12);
    expect(font.widthOfTextAtSize(long, size)).toBeLessThanOrEqual(box.width);
  });
});
