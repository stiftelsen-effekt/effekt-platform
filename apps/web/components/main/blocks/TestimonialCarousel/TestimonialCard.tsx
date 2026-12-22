import Link from "next/link";
import React from "react";
import { NavLink } from "../../../shared/components/Navbar/Navbar";
import { useRouterContext } from "../../../../context/RouterContext";
import { getHref, isAbsoluteUrl, LinkType, validateLink } from "../Links/Links";
import { isSafeHref } from "../StandaloneButton/isSafeHref";
import styles from "./TestimonialCarousel.module.scss";

export type Testimonial = {
  _key: string;
  quote?: string;
  description?: string;
  name?: string;
  tags?: string[];
  links?: (LinkType | NavLink)[];
};

/** Props for a card's link, or undefined when it has none, no page is chosen or it isn't safe */
const useLinkProps = (link?: LinkType | NavLink) => {
  const { articlesPagePath, fundraisersPath } = useRouterContext();
  if (!link || !validateLink(link)) return undefined;
  const { href, isFundraiser } = getHref(link, articlesPagePath, fundraisersPath);
  if (!isSafeHref(href)) return undefined;
  const newTab = link._type === "link" && link.newtab;
  return {
    href,
    prefetch: isFundraiser ? false : undefined,
    target: newTab ? "_blank" : undefined,
    rel: newTab ? "noopener noreferrer" : undefined,
  };
};

const QuoteMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 96 100" aria-hidden="true" focusable="false">
    <path d="M0 0H40V50C40 76 28 94 6 100L2 90C14 84 19 72 19 58H0Z" />
    <path d="M56 0H96V50C96 76 84 94 62 100L58 90C70 84 75 72 75 58H56Z" />
  </svg>
);

/** The contents of one card */
export const TestimonialCard: React.FC<{
  card: Testimonial;
  readMore: string;
  /** Whether the card's link can be reached with the keyboard */
  focusable: boolean;
}> = ({ card, readMore, focusable }) => {
  const link = useLinkProps(card.links?.[0]);
  const linkProps = link && { ...link, tabIndex: focusable ? undefined : -1 };
  const LinkElement = link && isAbsoluteUrl(link.href) ? "a" : Link;

  return (
    <>
      <div className={styles.aside}>
        <QuoteMark className={styles.mark} />
        {card.tags && card.tags.length > 0 && (
          <ul className={styles.tags}>
            {card.tags.slice(0, 3).map((tag, t) => (
              <li key={t}>{tag}</li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.body}>
        {card.quote && <p className={styles.quote}>{card.quote}</p>}
        {card.description && <p className={styles.description}>{card.description}</p>}
        {linkProps && (
          <LinkElement {...linkProps} className={styles.readmore} data-cy="testimonial-read-more">
            {readMore}
            <span className={styles.arrow} aria-hidden="true">
              →
            </span>
          </LinkElement>
        )}
        {card.name && (
          <p className={styles.name}>
            {linkProps ? (
              <>
                <LinkElement
                  {...linkProps}
                  className={styles.namelink}
                  data-cy="testimonial-name-link"
                >
                  <span className={styles.arrow} aria-hidden="true">
                    →
                  </span>
                  {card.name}
                </LinkElement>
                <span className={styles.nametext}>{card.name}</span>
              </>
            ) : (
              card.name
            )}
          </p>
        )}
      </div>
    </>
  );
};
