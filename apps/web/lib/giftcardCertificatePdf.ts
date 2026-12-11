import {
  drawTextField,
  layoutSinglelineText,
  PDFDocument,
  PDFName,
  PDFRef,
  PDFString,
  PDFTextField,
  rgb,
  TextAlignment,
  type AppearanceProviderFor,
  type PDFFont,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";

/**
 * The personal gift certificate: the product's PDF from Sanity, with its form fields filled in from
 * the gift card. The templates have these text fields (a PDF without them is served unchanged, as
 * the blank self-fill certificate):
 *
 * - `antall`: the number of units, locked (it is what was paid for), on the blank line
 * - `antall_linje` (optional, hidden): the whole line with the blank. Its tooltip (TU) is JSON
 *   `{ before, after, x, baseline, size }`; when present, the line is set again as running text
 *   with the number in it ("Med denne gaven blir 5 barn …"), without the blank's underline
 * - `mottaker`, `hilsen`, `avsender`: the recipient, greeting and giver, left editable so the
 *   buyer can change them before printing
 * - `lenke`: the recipient's page (gieffektivt.no/gave/<code>), locked and clickable
 * - `qr`: an empty box where the QR code of that link is drawn
 */
export const CERTIFICATE_FIELDS = {
  units: "antall",
  unitsLine: "antall_linje",
  recipient: "mottaker",
  message: "hilsen",
  sender: "avsender",
  link: "lenke",
  qr: "qr",
} as const;

export type CertificateGift = {
  units: number;
  recipientName: string;
  senderName: string;
  message: string | null;
  /** The recipient's page without https://, e.g. gieffektivt.no/gave/kxbmtrwpzd */
  link: string;
};

/**
 * Only the characters the font can draw: emoji and other symbols in a greeting are left out (a
 * PDF font can't fall back to another font for them), and the spaces around them tidied.
 */
export const drawableText = (text: string, font: PDFFont): string => {
  const supported = new Set(font.getCharacterSet());
  return Array.from(text.normalize("NFC"))
    .filter((ch) => ch === "\n" || supported.has(ch.codePointAt(0)!))
    .join("")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +\n/g, "\n")
    .trim();
};

const textField = (pdf: PDFDocument, name: string): PDFTextField | null => {
  const field = pdf.getForm().getFieldMaybe(name);
  return field instanceof PDFTextField ? field : null;
};

/** The template filled in for this gift card, or the template as it is if it has no fields */
export async function fillGiftCertificate(
  template: Uint8Array,
  gift: CertificateGift,
  fontBytes: Uint8Array,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(template);
  if (!textField(pdf, CERTIFICATE_FIELDS.units)) return template;
  pdf.registerFontkit(fontkit);
  // The whole font, not a subset: the editable fields must be able to draw what the buyer types
  // No ligatures: pdf-lib spaces a ligature ("ff" in gieffektivt) as the letters it replaces
  const font = await pdf.embedFont(fontBytes, { subset: false, features: { liga: false } });

  const form = pdf.getForm();
  const set = (name: string, value: string) => {
    const field = textField(pdf, name);
    // A length limit in a template would make setText throw on a long name or greeting
    field?.setMaxLength(undefined);
    field?.setText(value);
  };
  set(CERTIFICATE_FIELDS.recipient, drawableText(gift.recipientName, font));
  set(CERTIFICATE_FIELDS.message, drawableText(gift.message ?? "", font));
  set(CERTIFICATE_FIELDS.sender, drawableText(gift.senderName, font));
  // The greeting at the body text's size, smaller only if it doesn't fit its box
  const messageField = textField(pdf, CERTIFICATE_FIELDS.message);
  if (messageField) {
    const [{ box }] = widgetsOf(pdf, messageField);
    const text = messageField.getText() ?? "";
    messageField.setFontSize(fitFontSize(text, font, box, fieldFontSize(messageField)));
  }
  // A long name at a smaller size rather than cut off at the end of its line
  for (const name of [CERTIFICATE_FIELDS.recipient, CERTIFICATE_FIELDS.sender]) {
    const field = textField(pdf, name);
    if (!field) continue;
    const [{ box }] = widgetsOf(pdf, field);
    field.setFontSize(fitLineFontSize(field.getText() ?? "", font, box, fieldFontSize(field)));
  }
  form.updateFieldAppearances(font);
  // Drawn as PDF viewers draw them when someone edits them, so they don't jump on the first key
  messageField?.updateAppearances(font, viewerSpacedMultiline);
  for (const name of [CERTIFICATE_FIELDS.recipient, CERTIFICATE_FIELDS.sender])
    textField(pdf, name)?.updateAppearances(font, viewerCenteredSingleLine);

  // The number, link and QR code are fixed: drawn into the page in place of their fields. The
  // names and greeting stay fields the buyer can still edit.
  const url = `https://${gift.link.replace(/^https?:\/\//, "")}`;
  if (!setUnitsLine(pdf, gift.units, font))
    drawInPlace(pdf, CERTIFICATE_FIELDS.units, String(gift.units), font, "center");
  drawInPlace(pdf, CERTIFICATE_FIELDS.link, gift.link, font, "left", url);
  const qrField = textField(pdf, CERTIFICATE_FIELDS.qr);
  if (qrField) {
    const png = await QRCode.toBuffer(url, { margin: 0, width: 512, errorCorrectionLevel: "M" });
    const image = await pdf.embedPng(png);
    for (const { page, box } of widgetsOf(pdf, qrField)) {
      page.drawImage(image, box);
      // On screen, the QR code is a link too
      page.node.addAnnot(linkAnnotation(pdf, box, url));
    }
    form.removeField(qrField);
  }
  removeDanglingAnnotations(pdf);
  return pdf.save();
}

/** pdf-lib's removeField can leave the page pointing at the removed widgets: drop those */
function removeDanglingAnnotations(pdf: PDFDocument) {
  for (const page of pdf.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let i = annots.size() - 1; i >= 0; i--) {
      const entry = annots.get(i);
      if (entry instanceof PDFRef && !pdf.context.lookup(entry)) annots.remove(i);
    }
  }
}

type Box = { x: number; y: number; width: number; height: number };

const FIELD_PADDING = 1;

/**
 * A one-line field drawn the way Chrome's viewer (PDFium) redraws it once edited: the font's whole
 * height (ascent and descent) centred in the box. pdf-lib centres only the ascent, so an edited
 * name moved up by half the descent.
 */
const viewerCenteredSingleLine: AppearanceProviderFor<PDFTextField> = (field, widget, font) => {
  const { width, height } = widget.getRectangle();
  const size = fieldFontSize(field);
  const { line } = layoutSinglelineText(field.getText() ?? "", {
    alignment: TextAlignment.Left,
    fontSize: size,
    font,
    bounds: { x: FIELD_PADDING, y: 0, width: width - 2 * FIELD_PADDING, height },
  });
  const ascent = font.heightAtSize(size, { descender: false });
  const descent = font.heightAtSize(size) - ascent;
  return drawTextField({
    x: 0,
    y: 0,
    width,
    height,
    borderWidth: 0,
    color: undefined,
    borderColor: undefined,
    textLines: [{ encoded: line.encoded, x: line.x, y: (height - ascent + descent) / 2 }],
    textColor: rgb(0, 0, 0),
    font: font.name,
    fontSize: size,
    padding: FIELD_PADDING,
  });
};

/**
 * A multi-line field drawn the way Chrome's viewer (PDFium) redraws it once edited: from the top,
 * one line per font height (ascent to descent). pdf-lib's own appearance adds 20 % between lines
 * and starts lower, so the greeting visibly tightened and moved up on the first key press.
 */
const viewerSpacedMultiline: AppearanceProviderFor<PDFTextField> = (field, widget, font) => {
  const { width, height } = widget.getRectangle();
  const size = fieldFontSize(field);
  const lines = wrapText(field.getText() ?? "", font, size, width - 2 * FIELD_PADDING);
  const ascent = font.heightAtSize(size, { descender: false });
  const lineHeight = font.heightAtSize(size);
  return drawTextField({
    x: 0,
    y: 0,
    width,
    height,
    borderWidth: 0,
    color: undefined,
    borderColor: undefined,
    textLines: lines.map((line, i) => ({
      encoded: font.encodeText(line),
      x: FIELD_PADDING,
      y: height - FIELD_PADDING - ascent - i * lineHeight,
    })),
    textColor: rgb(0, 0, 0),
    font: font.name,
    fontSize: size,
    padding: FIELD_PADDING,
  });
};

/**
 * Sets the line with the number blank again as running text with the number in it, over a white
 * box that hides the printed line and its underline. False if the template has no such line.
 */
function setUnitsLine(pdf: PDFDocument, units: number, font: PDFFont): boolean {
  const field = textField(pdf, CERTIFICATE_FIELDS.unitsLine);
  const tooltip = field?.acroField.dict.lookupMaybe(PDFName.of("TU"), PDFString)?.decodeText();
  if (!field || !tooltip) return false;
  let line: { before: string; after: string; x: number; baseline: number; size: number };
  try {
    line = JSON.parse(tooltip);
  } catch {
    return false;
  }
  const isText = (v: unknown) => typeof v === "string";
  const isNumber = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  if (
    !isText(line?.before) ||
    !isText(line.after) ||
    !isNumber(line.x) ||
    !isNumber(line.baseline) ||
    !isNumber(line.size) ||
    line.size <= 0
  )
    return false;
  for (const { page, box } of widgetsOf(pdf, field)) {
    page.drawRectangle({ ...box, color: rgb(1, 1, 1) });
    page.drawText(`${line.before} ${units} ${line.after}`, {
      x: line.x,
      y: line.baseline,
      size: line.size,
      font,
      color: rgb(0, 0, 0),
    });
  }
  const form = pdf.getForm();
  form.removeField(field);
  const blank = textField(pdf, CERTIFICATE_FIELDS.units);
  if (blank) form.removeField(blank);
  return true;
}

/**
 * The largest size up to `max` (in half points, down to 7) at which `text`, wrapped at word
 * breaks, fits in the box
 */
export function fitFontSize(text: string, font: PDFFont, box: Box, max: number): number {
  // Wrapped exactly as the field is drawn (viewerSpacedMultiline), one font height per line
  const width = box.width - 2 * FIELD_PADDING;
  const height = box.height - 2 * FIELD_PADDING;
  const fits = (size: number) => {
    const lines = wrapText(text, font, size, width);
    return (
      lines.length * font.heightAtSize(size) <= height &&
      // A word longer than the line (a link, say) isn't broken: it must fit across too
      lines.every((line) => font.widthOfTextAtSize(line, size) <= width)
    );
  };
  for (let size = max; size > 7; size -= 0.5) if (fits(size)) return size;
  return 7;
}

/**
 * The text in lines no wider than `width`: its own line breaks kept, then broken between words.
 * A word wider than the line gets a line of its own. (pdf-lib's layoutMultilineText does the same
 * job but takes ~85 ms for a 300-character greeting, at each size tried.)
 */
export function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, "\n").split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(next, size) > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** The largest size up to `max` (in half points, down to 7) at which one line of text fits */
export function fitLineFontSize(text: string, font: PDFFont, box: Box, max: number): number {
  const width = box.width - 2 * FIELD_PADDING;
  for (let size = max; size > 7; size -= 0.5)
    if (font.widthOfTextAtSize(text, size) <= width) return size;
  return 7;
}

const widgetsOf = (pdf: PDFDocument, field: PDFTextField) =>
  field.acroField.getWidgets().map((widget) => ({
    page: pdf.getPages().find((p) => p.ref === widget.P()) ?? pdf.getPage(0),
    box: widget.getRectangle() as Box,
  }));

/** The field's font size from its default appearance ("/F0 12 Tf"), else 12 */
const fieldFontSize = (field: PDFTextField) => {
  const match = /([\d.]+)\s+Tf/.exec(field.acroField.getDefaultAppearance() ?? "");
  const size = match ? Number(match[1]) : 0;
  return size > 0 ? size : 12;
};

/** Draws `text` where the field is, vertically centred, then removes the field */
function drawInPlace(
  pdf: PDFDocument,
  name: string,
  text: string,
  font: PDFFont,
  align: "left" | "center",
  linkTo?: string,
) {
  const field = textField(pdf, name);
  if (!field) return;
  const size = fieldFontSize(field);
  for (const { page, box } of widgetsOf(pdf, field)) {
    const width = font.widthOfTextAtSize(text, size);
    const x = align === "center" ? box.x + (box.width - width) / 2 : box.x;
    const y = box.y + (box.height - font.heightAtSize(size, { descender: false })) / 2;
    page.drawText(text, { x, y, size, font });
    if (linkTo)
      page.node.addAnnot(linkAnnotation(pdf, { x, y: box.y, width, height: box.height }, linkTo));
  }
  pdf.getForm().removeField(field);
}

const linkAnnotation = (
  pdf: PDFDocument,
  box: { x: number; y: number; width: number; height: number },
  url: string,
) =>
  pdf.context.register(
    pdf.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [box.x, box.y, box.x + box.width, box.y + box.height],
      Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
    }),
  );
