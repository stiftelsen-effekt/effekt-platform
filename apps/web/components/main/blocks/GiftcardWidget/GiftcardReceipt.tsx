import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/router";
import { useMainLocale } from "../../../../context/MainLocaleContext";
import {
  isProcedureAvailable,
  publicTrpcFor,
  type RouterOutputs,
} from "../../../../lib/trpc/client";
import { giftCertificateHref } from "../../../../util/giftcardPaths";
import { fillGiftcardText, formatKroner, formatOsloDateTime } from "./giftcardForm";
import { giftcardSessionKey, type GiftcardReceiptDocument, type GiftcardSession } from "./types";
import styles from "./GiftcardWidget.module.scss";

export type GiftcardStatus = RouterOutputs["giftcard"]["status"];

/**
 * A purchase's details: number of units and price, when the SMS goes and to whom (or the
 * certificate link), and what happens next, from the product's "purchase details" texts.
 */
export const GiftcardPurchaseDetails: React.FC<{
  product: GiftcardReceiptDocument | null;
  status: GiftcardStatus;
  showCertificateLink?: boolean;
  /**
   * Under the bank details, which already show the amount: only the gift itself, without the
   * price and gift type rows
   */
  compact?: boolean;
}> = ({ product, status, showCertificateLink = true, compact = false }) => {
  const texts = product?.thank_you;
  const summary = product?.summary_step;
  const sendAt = status.sendAt ? formatOsloDateTime(status.sendAt) : "";

  // A PDF gift card is ready before the payment arrives; an SMS still waits for it
  const body =
    status.status === "pending" && status.delivery === "sms"
      ? texts?.pending_text
      : status.delivery === "sms"
        ? fillGiftcardText(texts?.sms_text, { dato: sendAt, mottaker: status.recipientName })
        : texts?.pdf_text;

  return (
    <div className={styles.receipt} data-cy="giftcard-receipt">
      <dl className={styles.summary}>
        <div>
          <dt>{summary?.units_label || product?.title}</dt>
          <dd>{status.units}</dd>
        </div>
        {!compact && (
          <div>
            <dt>{summary?.price_label || "Pris"}</dt>
            <dd>{formatKroner(status.amount)}</dd>
          </div>
        )}
        {status.delivery === "sms" ? (
          <div>
            <dt>{summary?.send_label || "Sendes"}</dt>
            <dd>{sendAt}</dd>
          </div>
        ) : (
          !compact && (
            <div>
              <dt>{summary?.format_label || "Gavetype"}</dt>
              <dd>{summary?.pdf_format_value || "Gavebevis"}</dd>
            </div>
          )
        )}
      </dl>
      {body && <p data-cy="giftcard-receipt-text">{body}</p>}
      {showCertificateLink &&
        status.code &&
        product?.has_certificate &&
        status.delivery === "pdf" && (
          <CertificateButton
            // Filled in for this gift card; a cancelled one has no code and no certificate
            href={giftCertificateHref(status.code)}
            label={texts?.certificate_link_text || "Last ned gavebeviset"}
          />
        )}
    </div>
  );
};

const noSubscription = () => () => {};
const STATUS_RETRIES = 5;
const STATUS_RETRY_MS = 3000;
const readSession = (kid: string | null): string | null => {
  if (!kid) return null;
  try {
    return sessionStorage.getItem(giftcardSessionKey(kid));
  } catch {
    return null;
  }
};

/**
 * The `giftcardreceipt` block, for the thank-you page after Vipps (?kid=… from the API's
 * redirect). It needs the registration token the purchase block kept in sessionStorage, so it
 * shows nothing in another browser or once the token has expired: the page's own blocks thank.
 */
export const GiftcardReceiptBlock: React.FC<{
  products: GiftcardReceiptDocument[];
  showCertificateLink?: boolean | null;
}> = ({ products, showCertificateLink }) => {
  const router = useRouter();
  const mainLocale = useMainLocale();
  const [status, setStatus] = useState<GiftcardStatus | null>(null);

  const kid = router.isReady && typeof router.query.kid === "string" ? router.query.kid : null;
  const rawSession = useSyncExternalStore(
    noSubscription,
    () => readSession(kid),
    () => null,
  );
  const session = useMemo<GiftcardSession | null>(() => {
    try {
      return rawSession ? JSON.parse(rawSession) : null;
    } catch {
      return null;
    }
  }, [rawSession]);

  useEffect(() => {
    if (!kid || !session?.registrationToken) return;
    if (!isProcedureAvailable(mainLocale, "giftcard.status")) return;
    const registrationToken = session.registrationToken;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Vipps's callback can arrive after the buyer is back: ask again a few times while pending
    const load = (attempt: number) =>
      publicTrpcFor(mainLocale)
        .giftcard.status.query({ KID: kid, registrationToken })
        .then((s) => {
          if (cancelled) return;
          setStatus(s);
          if (s.status === "pending" && attempt < STATUS_RETRIES) {
            timer = setTimeout(() => load(attempt + 1), STATUS_RETRY_MS);
          }
        })
        .catch((err) => console.warn("Could not load the gift card status", err));
    load(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [kid, session?.registrationToken, mainLocale]);

  if (!status) return null;
  const product = products.find((p) => p.slug?.current === status.product) ?? null;
  return (
    <GiftcardPurchaseDetails
      product={product}
      status={status}
      showCertificateLink={showCertificateLink !== false}
    />
  );
};

/**
 * The certificate download. The PDF is made on request and takes a moment, so the button fetches
 * it itself and shows a spinner until the file is saved. If that fails, it says so under the
 * button (the link itself still works, e.g. opened in a new tab).
 */
const CertificateButton: React.FC<{ href: string; label: string }> = ({ href, label }) => {
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const download = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    // A new tab, a save-as and the like stay with the browser
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const response = await fetch(href);
      if (!response.ok) throw new Error(`${response.status}`);
      const name =
        /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ??
        "gavebevis.pdf";
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  return (
    <>
      <a
        href={href}
        onClick={download}
        className={`${styles.button} ${styles.downloadButton}`}
        aria-busy={loading || undefined}
        data-cy="giftcard-certificate-link"
      >
        {label} ↓{loading && <span className={styles.spinner} aria-hidden />}
      </a>
      {failed && (
        <p className={styles.error} role="alert">
          Vi fikk ikke lastet ned gavebeviset. Prøv igjen om litt.
        </p>
      )}
    </>
  );
};
