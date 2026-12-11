import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NextApiRequest, NextApiResponse } from "next";
import { TRPCClientError } from "@trpc/client";
import type { GiftcardGift } from "@effekt/api/giftcard";
import { publicTrpcFor } from "../../../lib/trpc/client";
import { fillGiftCertificate } from "../../../lib/giftcardCertificatePdf";
import { getGiftcardCertificateTemplateUrl } from "../../giftcardCertificate";
import { GIFT_PATH, isGiftCode } from "../../../util/giftcardPaths";
import { getDemoGift } from "../../../util/giftDemos";

/**
 * The gift certificate filled in for one gift card: /api/gavebevis/<code>, linked from the
 * buyer's receipt e-mail and thank-you page. The product's PDF from Sanity with the number, names,
 * greeting, the recipient's link and its QR code (lib/giftcardCertificatePdf). Like the recipient's
 * page, only paid gift cards have one (the API answers NOT_FOUND for the rest), and the random code
 * is the only key.
 */

/** Read with the route: listed in next.config.ts's outputFileTracingIncludes */
const FONT = path.join(process.cwd(), "lib/fonts/ESKlarheitGrotesk-Regular.ttf");

/** null: no such gift card. "unavailable": the API couldn't answer */
const fetchGift = async (code: string): Promise<GiftcardGift | null | "unavailable"> => {
  const demo = getDemoGift(code, process.env.VERCEL_ENV, process.env.NODE_ENV);
  if (demo) return demo;
  try {
    return await publicTrpcFor("no").giftcard.gift.query({ code });
  } catch (err) {
    if (err instanceof TRPCClientError && err.data?.httpStatus === 404) return null;
    console.error("Gift certificate: the API did not answer", err);
    return "unavailable";
  }
};

/** The recipient's page as printed: this site's host and /gave/<code>, without https:// */
const recipientLink = (req: NextApiRequest, code: string) => {
  const host = String(req.headers["x-forwarded-host"] ?? req.headers.host ?? "gieffektivt.no");
  return `${host.split(",")[0].trim()}/${GIFT_PATH}/${code}`;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).end();
  }
  const code = typeof req.query.code === "string" ? req.query.code : "";
  if (!isGiftCode(code)) return res.status(404).send("Fant ikke gavekortet");

  const gift = await fetchGift(code);
  if (gift === null) return res.status(404).send("Fant ikke gavekortet");
  if (gift === "unavailable") return res.status(503).send("Prøv igjen om litt");

  const templateUrl = await getGiftcardCertificateTemplateUrl(gift.product);
  if (!templateUrl) return res.status(404).send("Dette gavekortet har ikke noe gavebevis");
  const [template, font] = await Promise.all([
    fetch(templateUrl).then(async (r) => {
      if (!r.ok) throw new Error(`Certificate template: ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    }),
    readFile(FONT),
  ]);

  const pdf = await fillGiftCertificate(
    template,
    {
      units: gift.units,
      recipientName: gift.recipientName,
      senderName: gift.senderName,
      message: gift.message,
      link: recipientLink(req, code),
    },
    font,
  );
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="gavebevis-${gift.product}.pdf"`);
  res.setHeader("Content-Length", String(pdf.byteLength));
  return res.status(200).send(Buffer.from(pdf));
}

export const config = {
  // The filled-in PDF carries the template's photo; some are close to 2 MB
  api: { responseLimit: "8mb" },
};
