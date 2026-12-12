import React from "react";
import Script from "next/script";
import { isGwwcEmbedUrl } from "../../../../studio/validators/gwwcEmbedUrl";
import styles from "./PledgeEmbed.module.scss";

/**
 * Giving What We Can's script for partner sites. It defines the <gwwc-pledge-flow> element,
 * which puts the form in an iframe and resizes it to the form's height as the person goes
 * through it. It must be allowed by script-src in next.config.ts.
 */
export const GWWC_PLEDGE_SCRIPT = "https://www.givingwhatwecan.org/pledge/pledge_iframe.js";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "gwwc-pledge-flow": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        "embed-url": string;
      };
    }
  }
}

/** GWWC's pledge form for the partner page at `embedUrl`; nothing for any other URL. */
export const PledgeEmbed: React.FC<{ embedUrl?: string }> = ({ embedUrl }) => {
  if (!isGwwcEmbedUrl(embedUrl)) return null;

  return (
    <div className={styles.wrapper}>
      <gwwc-pledge-flow embed-url={embedUrl} />
      <Script src={GWWC_PLEDGE_SCRIPT} strategy="afterInteractive" />
    </div>
  );
};
