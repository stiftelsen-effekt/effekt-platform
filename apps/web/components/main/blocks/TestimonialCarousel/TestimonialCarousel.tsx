import Link from "next/link";
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { stegaClean } from "@sanity/client/stega";
import { NavLink } from "../../../shared/components/Navbar/Navbar";
import { useRouterContext } from "../../../../context/RouterContext";
import { getHref, isAbsoluteUrl, LinkType } from "../Links/Links";
import { isSafeHref } from "../StandaloneButton/isSafeHref";
import styles from "./TestimonialCarousel.module.scss";

export type TestimonialCard = {
  _key: string;
  quote?: string;
  description?: string;
  name?: string;
  tags?: string[];
  links?: (LinkType | NavLink)[];
};

export type TestimonialCarouselProps = {
  testimonials?: TestimonialCard[];
  read_more_label?: string;
  locale?: string;
};

type Texts = { readMore: string; previous: string; next: string; goTo: string; slide: string };

const TEXTS: Record<string, Texts> = {
  no: {
    readMore: "Les mer",
    previous: "Forrige",
    next: "Neste",
    goTo: "Vis sitat",
    slide: "av",
  },
  sv: {
    readMore: "Läs mer",
    previous: "Föregående",
    next: "Nästa",
    goTo: "Visa citat",
    slide: "av",
  },
  dk: { readMore: "Læs mere", previous: "Forrige", next: "Næste", goTo: "Vis citat", slide: "af" },
  en: {
    readMore: "Read more",
    previous: "Previous",
    next: "Next",
    goTo: "Show quote",
    slide: "of",
  },
};

export const getTestimonialTexts = (locale?: string): Texts =>
  TEXTS[stegaClean(locale) ?? ""] ?? TEXTS.no;

/** The href of a card's link, or undefined when it has none or it isn't safe to render */
const useCardHref = () => {
  const { articlesPagePath, fundraisersPath } = useRouterContext();
  return (card: TestimonialCard) => {
    const link = card.links?.[0];
    if (!link) return undefined;
    const { href, isFundraiser } = getHref(link, articlesPagePath, fundraisersPath);
    if (!href || !isSafeHref(href)) return undefined;
    return { href, isFundraiser, newTab: link._type === "link" && !!link.newtab };
  };
};

const QuoteMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 96 100" aria-hidden="true" focusable="false">
    <path d="M0 0H40V50C40 76 28 94 6 100L2 90C14 84 19 72 19 58H0Z" />
    <path d="M56 0H96V50C96 76 84 94 62 100L58 90C70 84 75 72 75 58H56Z" />
  </svg>
);

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const TestimonialCarousel: React.FC<TestimonialCarouselProps> = ({
  testimonials,
  read_more_label,
  locale,
}) => {
  const cards = (testimonials ?? []).filter((t) => t && (t.quote || t.name));
  const n = cards.length;
  const many = n > 1;
  const texts = getTestimonialTexts(locale);
  const readMore = read_more_label || texts.readMore;
  const cardHref = useCardHref();

  // The carousel goes round for ever: the cards are laid out three times over, and it starts on
  // the first card of the middle copy, so there is a quote on either side from the start. Once a
  // scroll settles in the first or last copy, it jumps without animation to the same card in the
  // middle copy. Every copy of the active card looks active, so the jump can't be seen.
  const slides = many ? [...cards, ...cards, ...cards] : cards;
  const start = many ? n : 0;

  const viewportRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  // Position in `slides` of the card in the centre
  const [active, setActive] = useState(start);
  // The same index, for the scroll and resize handlers
  const activeRef = useRef(start);
  const select = useCallback((i: number) => {
    activeRef.current = i;
    setActive(i);
  }, []);

  // While an arrow, dot or click slides to a card, that card stays active until the slide ends.
  // Without this the card being left took back the active look halfway, which made it blink.
  const target = useRef<number | null>(null);
  const targetLeft = useRef(0);

  /** Centres slide i in the viewport */
  const goTo = useCallback(
    (i: number, instant = false) => {
      const viewport = viewportRef.current;
      const index = Math.max(0, Math.min(cardRefs.current.length - 1, i));
      const card = cardRefs.current[index];
      if (!viewport || !card) return;
      const smooth = !instant && !prefersReducedMotion();
      const left = card.offsetLeft - (viewport.clientWidth - card.clientWidth) / 2;
      target.current = smooth ? index : null;
      targetLeft.current = left;
      viewport.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });
      select(index);
    },
    [select],
  );

  /** The slide whose centre is closest to the viewport's */
  const closestSlide = () => {
    const viewport = viewportRef.current;
    if (!viewport) return activeRef.current;
    const centre = viewport.scrollLeft + viewport.clientWidth / 2;
    let closest = activeRef.current;
    let distance = Infinity;
    cardRefs.current.forEach((card, i) => {
      if (!card) return;
      const d = Math.abs(card.offsetLeft + card.clientWidth / 2 - centre);
      if (d < distance) {
        distance = d;
        closest = i;
      }
    });
    return closest;
  };

  /** Moves from a copy at either end back to the same card in the middle copy */
  const recentre = () => {
    const p = activeRef.current;
    if (many && (p < n || p >= 2 * n)) goTo((p % n) + n, true);
  };

  // The active card is the one closest to the centre, whatever moved it (swipe, trackpad, buttons)
  const frame = useRef<number | null>(null);
  const settle = useRef<number | null>(null);
  /** When scrolling stops: let go of the target, then move back to the middle copy if needed */
  const onSettle = () => {
    const viewport = viewportRef.current;
    // A slide to a card can pause on the way; wait until it gets there
    if (target.current !== null && viewport) {
      if (Math.abs(viewport.scrollLeft - targetLeft.current) > 2) return;
    }
    target.current = null;
    const closest = closestSlide();
    if (closest !== activeRef.current) select(closest);
    recentre();
  };

  /** The reader takes over (swipe, trackpad, mouse): follow them instead of the target */
  const release = () => {
    target.current = null;
  };

  const onScroll = () => {
    if (settle.current !== null) window.clearTimeout(settle.current);
    settle.current = window.setTimeout(onSettle, 150);
    if (frame.current !== null || target.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      if (target.current !== null) return;
      const closest = closestSlide();
      if (closest !== activeRef.current) select(closest);
    });
  };

  // Start centred on the middle copy before the first paint
  useLayoutEffect(() => {
    goTo(activeRef.current, true);
  }, [goTo]);

  // Keep the active card centred when the layout changes size (e.g. rotating a phone)
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => goTo(activeRef.current, true));
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [goTo]);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (settle.current !== null) window.clearTimeout(settle.current);
    },
    [],
  );

  if (n === 0) return null;
  const current = active % n;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!many) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(active + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(active - 1);
    }
  };

  return (
    <section
      // One quote gets its own look: a white card with an outline, no black band
      className={`${styles.carousel} ${many ? "" : styles.solo}`}
      data-layout={many ? "carousel" : "single"}
      aria-roledescription="carousel"
      onKeyDown={onKeyDown}
      data-cy="testimonial-carousel"
    >
      <div
        className={styles.viewport}
        ref={viewportRef}
        onScroll={onScroll}
        onWheel={release}
        onTouchStart={release}
        onPointerDown={release}
      >
        {slides.map((card, i) => {
          const isActive = i % n === current;
          const isCentre = i === active;
          const isCopy = many && (i < n || i >= 2 * n);
          const link = cardHref(card);
          const LinkElement = link && isAbsoluteUrl(link.href) ? "a" : Link;
          const linkProps = link && {
            // nosemgrep: typescript.react.security.audit.react-href-var.react-href-var -- href passed isSafeHref in useCardHref
            href: link.href,
            prefetch: link.isFundraiser ? false : undefined,
            target: link.newTab ? "_blank" : undefined,
            rel: link.newTab ? "noopener noreferrer" : undefined,
            tabIndex: isCentre ? undefined : -1,
          };

          return (
            <article
              key={`${i}-${card._key}`}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className={`${styles.card} ${isActive ? styles.active : ""}`}
              aria-roledescription="slide"
              aria-label={isCopy ? undefined : `${(i % n) + 1} ${texts.slide} ${n}`}
              aria-hidden={isCentre ? undefined : true}
              // A peeking neighbour is a big target: clicking it brings it to the centre
              onClickCapture={
                isCentre
                  ? undefined
                  : (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      goTo(i);
                    }
              }
              data-cy="testimonial-card"
            >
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
                {link && linkProps && (
                  <LinkElement
                    {...linkProps}
                    className={styles.readmore}
                    data-cy="testimonial-read-more"
                  >
                    {readMore}
                    <span className={styles.arrow} aria-hidden="true">
                      →
                    </span>
                  </LinkElement>
                )}
                {card.name && (
                  <p className={styles.name}>
                    {link && linkProps ? (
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
            </article>
          );
        })}
      </div>

      {many && (
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.step}
            onClick={() => goTo(active - 1)}
            aria-label={texts.previous}
          >
            <span aria-hidden="true">←</span>
          </button>
          <div className={styles.dots}>
            {cards.map((card, i) => (
              <button
                key={card._key ?? i}
                type="button"
                className={`${styles.dot} ${i === current ? styles.dotactive : ""}`}
                onClick={() => goTo(active - current + i)}
                aria-label={`${texts.goTo} ${i + 1} ${texts.slide} ${n}`}
                aria-current={i === current ? "true" : undefined}
              />
            ))}
          </div>
          <button
            type="button"
            className={styles.step}
            onClick={() => goTo(active + 1)}
            aria-label={texts.next}
          >
            <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </section>
  );
};
