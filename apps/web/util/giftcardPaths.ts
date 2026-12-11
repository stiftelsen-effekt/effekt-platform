/**
 * Gift card paths outside Sanity's pages. The gift card pages are generic pages with the
 * `giftcardwidget` block (and /gavekort-mottatt, where the API sends buyers back from Vipps, one
 * with the `giftcardreceipt` block).
 */

/** The certificate filled in for one gift card (pages/api/gavebevis/[code]) */
export const giftCertificateHref = (code: string) => `/api/gavebevis/${code}`;

/** The recipient's page: /gave/<code>, the link in the gift card SMS */
export const GIFT_PATH = "gave";

/** A recipient code as the API makes them (giftcards/text.ts): 10 lower case consonants */
export const isGiftCode = (code: string) => /^[bcdfghjkmnpqrstvwxz]{10}$/.test(code);
