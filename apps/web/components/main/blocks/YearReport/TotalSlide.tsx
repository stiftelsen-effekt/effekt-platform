import React, { useEffect, useRef, useState } from "react";
import { useNoMotion, useReveal } from "../GiftcardRecipient/motion";
import gift from "../GiftcardRecipient/GiftPage.module.scss";
import type { YearReport } from "./buildYearReport";
import { ui, type ReportLocale } from "./content";
import { createMonthSquares, type RowScale } from "./monthSquares";
import styles from "./TotalSlide.module.scss";

/**
 * What the donor gave. The squares that fell off the cover land here as kroner, month by month,
 * and the total counts them as they land. Pointing at a month (or tapping, or tabbing to it) shows
 * its amount.
 */
export const TotalSlide: React.FC<{
  report: YearReport;
  locale: ReportLocale;
  /** An amount as text: "6 800 kr" */
  format: (amount: number) => string;
  innerRef: React.MutableRefObject<HTMLElement | null>;
}> = ({ report, locale, format, innerRef }) => {
  const t = ui[locale];
  const noMotion = useNoMotion();
  const [revealRef, visible] = useReveal<HTMLElement>(0.3);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const squaresRef = useRef<ReturnType<typeof createMonthSquares> | null>(null);
  const [landed, setLanded] = useState(0);
  const [scale, setScale] = useState<RowScale | null>(null);
  const [active, setActive] = useState<number | null>(null);
  // By value: the report is built anew on every render
  const monthsKey = report.months.join();

  useEffect(() => {
    const section = revealRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;
    const squares = createMonthSquares(
      canvas,
      getComputedStyle(section).color,
      monthsKey.split(",").map(Number),
      setLanded,
    );
    squaresRef.current = squares;
    const measure = () => {
      const outer = section.getBoundingClientRect();
      const inner = stage.getBoundingClientRect();
      const { perRow, exact } = squares.layout(outer.width, outer.height, {
        left: inner.left - outer.left,
        top: inner.top - outer.top,
        width: inner.width,
        height: inner.height,
      });
      setScale({ perRow, exact });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => {
      observer.disconnect();
      squares.destroy();
      squaresRef.current = null;
    };
  }, [monthsKey, revealRef]);

  useEffect(() => {
    if (visible) squaresRef.current?.start(noMotion);
  }, [visible, noMotion, monthsKey]);

  useEffect(() => squaresRef.current?.highlight(active), [active]);

  const total = format(report.total);
  const settled = landed >= report.total - 0.5;
  const monthName = (month: number) => {
    const name = new Intl.DateTimeFormat(locale === "dk" ? "da-DK" : "nb-NO", {
      month: "long",
    }).format(new Date(2026, month, 15));
    return name[0].toUpperCase() + name.slice(1);
  };

  return (
    <section
      ref={(el) => {
        revealRef.current = el;
        innerRef.current = el;
      }}
      className={`${gift.slide} ${styles.total}`}
      data-dark="true"
    >
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden />
      <div className={styles.text}>
        <h2 className={styles.youGave}>{t.youGave}</h2>
        <p className={styles.hidden}>{total}</p>
        {/* As large as fits: sized by the number of characters in the final amount */}
        <p
          className={styles.number}
          style={{ "--characters": total.length } as React.CSSProperties}
          aria-hidden
        >
          {format(landed)}
        </p>
        <p className={styles.gifts}>{t.gifts(report.donations)}</p>
      </div>

      <div ref={stageRef} className={styles.stage} onPointerLeave={() => setActive(null)}>
        {report.months.map((amount, month) => (
          <button
            key={month}
            type="button"
            aria-label={`${monthName(month)}: ${format(amount)}`}
            data-active={active === month}
            // Not on enter: the slide can scroll in under a mouse that isn't pointing at anything
            onPointerMove={() => {
              if (settled) setActive(month);
            }}
            onFocus={() => setActive(month)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(month)}
          >
            <span className={styles.monthLong}>{t.months[month]}</span>
            <span className={styles.monthShort}>{t.months[month][0]}</span>
          </button>
        ))}
      </div>
      <p className={styles.caption} aria-hidden>
        {active !== null
          ? `${monthName(active)}: ${format(report.months[active])}`
          : scale && t.perRow(format(scale.perRow), scale.exact)}
      </p>
    </section>
  );
};
