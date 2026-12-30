import React, { useEffect, useRef } from "react";
import { SiteLogo } from "../GiftcardRecipient/GiftPage";
import { useNoMotion } from "../GiftcardRecipient/motion";
import gift from "../GiftcardRecipient/GiftPage.module.scss";
import { ui, type ReportLocale } from "./content";
import { yearShape, type CellShape } from "./coverShapes";
import { createSquares, type Area } from "./coverSquares";
import styles from "./Cover.module.scss";

const FIRST_SHAPE_MS = 500;

/**
 * The front page. "This is what you gave to in" … and loose squares fly together into the year.
 * They move away from the pointer, jump when pressed, and fall when the page scrolls on. With
 * reduced motion the year is simply there.
 */
export const Cover: React.FC<{
  year: number;
  locale: ReportLocale;
  onNext: () => void;
}> = ({ year, locale, onNext }) => {
  const t = ui[locale];
  const noMotion = useNoMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;
    const { color, fontFamily } = getComputedStyle(section);
    const squares = createSquares(canvas, color, noMotion);
    let area: Area = { left: 0, top: 0, width: 0, height: 0 };
    let yearCells: CellShape | null = null;
    let began = false;
    let cancelled = false;

    const measure = () => {
      const outer = section.getBoundingClientRect();
      const inner = stage.getBoundingClientRect();
      area = {
        left: inner.left - outer.left,
        top: inner.top - outer.top,
        width: inner.width,
        height: inner.height,
      };
      squares.resize(outer.width, outer.height);
      yearCells = yearShape(year, fontFamily, inner.height > inner.width * 0.8);
      // One for every place in the year, so it has no holes
      squares.scatter(yearCells?.cells.length ?? 0);
    };
    const show = (instant: boolean) => {
      if (yearCells) squares.show(yearCells, area, instant);
    };
    const onScroll = () =>
      squares.scroll(-section.getBoundingClientRect().top / section.offsetHeight);
    const at = (e: PointerEvent) => {
      const box = section.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const onMove = (e: PointerEvent) => squares.point(at(e));
    const onLeave = () => squares.point(null);
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("button, a")) return;
      const { x, y } = at(e);
      squares.burst(x, y);
    };

    measure();
    onScroll();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The year is drawn in the site's typeface, so it has to be loaded first
    void document.fonts
      .load(`400 40px ${fontFamily}`, String(year))
      .then(
        () => 0,
        () => 0,
      )
      .then(() => {
        if (cancelled) return;
        measure();
        timer = setTimeout(
          () => {
            began = true;
            show(noMotion);
          },
          noMotion ? 0 : FIRST_SHAPE_MS,
        );
      });

    const observer = new ResizeObserver(() => {
      measure();
      if (began) show(true);
    });
    observer.observe(stage);
    window.addEventListener("scroll", onScroll, { passive: true });
    if (!noMotion) {
      section.addEventListener("pointermove", onMove);
      section.addEventListener("pointerleave", onLeave);
      section.addEventListener("pointercancel", onLeave);
      section.addEventListener("pointerdown", onDown);
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      section.removeEventListener("pointercancel", onLeave);
      section.removeEventListener("pointerdown", onDown);
      squares.destroy();
    };
  }, [year, noMotion]);

  return (
    <section ref={sectionRef} className={`${gift.slide} ${styles.cover}`} data-dark="true">
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden />
      <div className={styles.top}>
        {locale === "dk" ? (
          <span>Giv Effektivt.</span>
        ) : (
          <div className={styles.logo}>
            <SiteLogo priority />
          </div>
        )}
      </div>

      <h1 className={styles.hidden}>
        {t.coverHeading} {year}
      </h1>
      <p className={styles.headline} aria-hidden>
        <span>
          {t.coverHeading.split(" ").map((word, i) => (
            <React.Fragment key={i}>
              <span className={styles.word}>
                <span style={{ animationDelay: `${i * 70}ms` }}>{word}</span>
              </span>{" "}
            </React.Fragment>
          ))}
        </span>
      </p>
      <div ref={stageRef} className={styles.stage} />

      <div className={styles.bottom}>
        <button type="button" className={styles.next} onClick={onNext}>
          {t.coverNext} <span aria-hidden>↓</span>
        </button>
      </div>
    </section>
  );
};
