import React from "react";
import { useMainLocale } from "../../../../context/MainLocaleContext";
import { Testimonial, TestimonialCard } from "./TestimonialCard";
import { useLoopingCarousel } from "./useLoopingCarousel";
import styles from "./TestimonialCarousel.module.scss";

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

export const TestimonialCarousel: React.FC<{
  testimonials?: Testimonial[];
  read_more_label?: string;
}> = ({ testimonials, read_more_label }) => {
  const texts = TEXTS[useMainLocale()] ?? TEXTS.no;
  const readMore = read_more_label || texts.readMore;

  const cards = (testimonials ?? []).filter((t) => t && (t.quote || t.name));
  const n = cards.length;
  const many = n > 1;
  // Three copies, so it can go round for ever (see useLoopingCarousel)
  const slides = many ? [...cards, ...cards, ...cards] : cards;
  const { active, goTo, viewportRef, setCard, onScroll, release } = useLoopingCarousel(n);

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
      aria-roledescription={many ? "carousel" : undefined}
      onKeyDown={onKeyDown}
      data-cy="testimonial-carousel"
    >
      <div
        className={styles.viewport}
        ref={viewportRef}
        tabIndex={many ? -1 : undefined}
        onScroll={onScroll}
        onWheel={release}
        onTouchStart={release}
        onPointerDown={release}
      >
        {slides.map((card, i) => {
          const isActive = i % n === current;
          const isCentre = i === active;

          return (
            <article
              key={`${i}-${card._key}`}
              ref={(el) => setCard(i, el)}
              className={`${styles.card} ${isActive ? styles.active : ""}`}
              aria-roledescription={many ? "slide" : undefined}
              aria-label={many ? `${(i % n) + 1} ${texts.slide} ${n}` : undefined}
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
              <TestimonialCard card={card} readMore={readMore} focusable={isCentre} />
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
