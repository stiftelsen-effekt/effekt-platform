import React, { useContext, useEffect, useRef, useState } from "react";
import { SEO } from "../../../shared/seo/Seo";
import {
  EffektButton,
  EffektButtonVariant,
} from "../../../shared/components/EffektButton/EffektButton";
import { WidgetContext } from "../../layout/layout";
import { RecurringDonation } from "../../../shared/components/Widget/types/Enums";
import {
  Counting,
  NumberLocaleContext,
  Slide,
  Stat,
  StoryChapter,
  formatNumber,
} from "../GiftcardRecipient/GiftPage";
import { useCountUp, useNoMotion } from "../GiftcardRecipient/motion";
import gift from "../GiftcardRecipient/GiftPage.module.scss";
import {
  buildYearReport,
  displayFigure,
  mainPart,
  partsWithSlides,
  wholePercentages,
  type ReportDonation,
  type ReportPart,
  type YearReport as Report,
} from "./buildYearReport";
import {
  causeAreaContent,
  findRecipient,
  fundStory,
  shortStory,
  ui,
  type ReportLocale,
} from "./content";
import { Cover } from "./Cover";
import { TotalSlide } from "./TotalSlide";
import styles from "./YearReport.module.scss";

export type YearReportDonor = {
  name: string;
  locale: ReportLocale;
  year: number;
  donations: ReportDonation[];
  /** An active monthly agreement. null: we couldn't find out, and then we don't ask for one */
  hasRecurringAgreement: boolean | null;
  /** For reviewing the texts: all slides for every recipient, not only the largest */
  showEverything?: boolean;
};

/** Examples of what Smart fordeling supports, when the donor gave more to something else */
const SHORT_FUND_EXAMPLES = 2;
const MAX_SQUARES = 100;
/** Set on <html> while the report is open: slides snap into place (GiftPage.module.scss) */
const SNAP_CLASS = "gift-snap";

const numberLocale = (locale: ReportLocale) => (locale === "dk" ? "da-DK" : "nb-NO");
const kroner = (amount: number, locale: ReportLocale) =>
  `${formatNumber(Math.round(amount), 0, numberLocale(locale))} ${locale === "dk" ? "kr." : "kr"}`;
/** For Stat, which reads a point as a decimal mark: the number is formatted there */
const kronerStat = (amount: number, locale: ReportLocale) =>
  `${Math.round(amount)} ${locale === "dk" ? "kr." : "kr"}`;

const partTitle = (part: ReportPart, locale: ReportLocale) => {
  if (part.kind === "operations") return ui[locale].operations;
  if (part.kind === "fund") return ui[locale].fundTitle;
  return findRecipient(part.recipient)?.title[locale] ?? part.recipient;
};

const unitText = (part: ReportPart, value: number, locale: ReportLocale) => {
  const figure = findRecipient(part.recipient)?.figure;
  return (value === 1 ? figure?.one : figure?.many)?.[locale] ?? part.unit ?? "";
};

/**
 * A donor's year as full-screen slides, in the gift card recipient page's design: a cover, what
 * they gave, where it went, and what it did, with a figure where there is one and
 * what the recipient does where there isn't. Which slides are shown follows from the donations
 * (buildYearReport).
 */
export const YearReport: React.FC<{ donor: YearReportDonor }> = ({ donor }) => {
  const { locale } = donor;
  const t = ui[locale];
  const report = buildYearReport(donor.donations, donor.year, locale);
  const noMotion = useNoMotion();
  const totalRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (noMotion) return;
    const root = document.documentElement;
    root.classList.add(SNAP_CLASS);
    return () => root.classList.remove(SNAP_CLASS);
  }, [noMotion]);

  return (
    <NumberLocaleContext.Provider value={numberLocale(locale)}>
      <main className={`${gift.page} ${styles.report}`} lang={locale === "dk" ? "da" : "nb"}>
        <SEO
          title={t.title(donor.year)}
          description={t.title(donor.year)}
          siteName={locale === "dk" ? "Giv Effektivt" : "Gi Effektivt"}
          noIndex
        />
        <Cover
          year={report.year}
          locale={locale}
          onNext={() =>
            totalRef.current?.scrollIntoView({ behavior: noMotion ? "auto" : "smooth" })
          }
        />
        <ReportSlides
          report={report}
          locale={locale}
          totalRef={totalRef}
          hasRecurringAgreement={donor.hasRecurringAgreement}
          showEverything={donor.showEverything}
        />
      </main>
    </NumberLocaleContext.Provider>
  );
};

const ReportSlides: React.FC<{
  report: Report;
  locale: ReportLocale;
  totalRef: React.MutableRefObject<HTMLElement | null>;
  hasRecurringAgreement: boolean | null;
  showEverything?: boolean;
}> = ({ report, locale, totalRef, hasRecurringAgreement, showEverything = false }) => {
  const t = ui[locale];
  // With several cause areas, each has its own: after the next area's slides it would seem part of it
  const moreIn = (area: Report["causeAreas"][number]["key"]) =>
    more.filter((p) => p.causeArea === area);
  const operations = report.parts.filter((p) => p.kind === "operations");
  const slices = [
    ...report.parts.map((p) => ({ label: partTitle(p, locale), amount: p.amount })),
    ...(report.pending ? [{ label: t.pendingShare, amount: report.pending }] : []),
  ];

  const main = mainPart(report);
  // Norway has one cause area, and with only one there is nothing to tell apart
  const severalAreas = locale === "dk" && report.causeAreas.length > 1;
  const own = partsWithSlides(report, severalAreas);
  const more = showEverything
    ? []
    : report.parts.filter((p) => p.kind !== "operations" && !own.includes(p));
  const areas: Area[] = severalAreas
    ? report.causeAreas.map((area) => ({
        title: area.key ? causeAreaContent[area.key].title[locale] : t.other,
        intro: area.key ? causeAreaContent[area.key].intro[locale] : undefined,
        amount: area.amount,
        slices: [
          ...report.parts
            .filter((p) => p.kind !== "operations" && p.causeArea === area.key)
            .map((p) => ({ label: partTitle(p, locale), amount: p.amount })),
          ...(area.pending ? [{ label: t.pendingShare, amount: area.pending, pending: true }] : []),
        ],
      }))
    : [];
  // What belongs to no cause area: our own work, and undistributed money we can't place
  const unplaced = report.pending - report.causeAreas.reduce((sum, a) => sum + a.pending, 0);
  const rest = [
    ...operations.map((p) => ({ label: partTitle(p, locale), amount: p.amount })),
    ...(unplaced >= 1 ? [{ label: t.pendingShare, amount: unplaced }] : []),
  ];

  return (
    <>
      <TotalSlide
        report={report}
        locale={locale}
        format={(amount) => kroner(amount, locale)}
        innerRef={totalRef}
      />
      {slices.length > 1 && (
        // With several cause areas only the areas: each one's own slide shows what is in it
        <WhereSlide
          slices={
            areas.length > 0
              ? [...areas.map((a) => ({ label: a.title, amount: a.amount })), ...rest]
              : slices
          }
          locale={locale}
        />
      )}

      {report.causeAreas.map((area, i) => (
        <React.Fragment key={area.key ?? "other"}>
          {areas[i] && <CauseAreaSlide area={areas[i]} locale={locale} />}
          {report.parts
            .filter((p) => p.kind !== "operations" && p.causeArea === area.key && !more.includes(p))
            .map((part) => (
              <PartSlides
                key={`${part.kind}${part.recipient}${part.unit}`}
                part={part}
                year={report.year}
                everything={slices.length === 1}
                full={showEverything || part === main}
                locale={locale}
              />
            ))}
          {areas[i] && moreIn(area.key).length > 0 && (
            <MoreSlide parts={moreIn(area.key)} locale={locale} />
          )}
        </React.Fragment>
      ))}

      {!severalAreas && more.length > 0 && <MoreSlide parts={more} locale={locale} />}
      {operations.map((part) => (
        <AmountSlide
          key={part.recipient}
          heading={t.operations}
          amount={part.amount}
          text={t.operationsText}
          locale={locale}
        />
      ))}
      {report.pending > 0 && (
        <AmountSlide
          heading={t.pending}
          amount={report.pending}
          text={t.pendingText}
          locale={locale}
        />
      )}
      <ClosingSlide locale={locale} hasRecurringAgreement={hasRecurringAgreement} />
    </>
  );
};

type Slice = { label: string; amount: number; pending?: boolean };
type Area = { title: string; intro?: string; amount: number; slices: Slice[] };

/** Before each cause area: what it is about, and how the donor's money was shared within it */
const CauseAreaSlide: React.FC<{
  area: Area;
  locale: ReportLocale;
}> = ({ area, locale }) => {
  const largest = Math.max(...area.slices.map((s) => s.amount), 1);
  return (
    <Slide dark>
      {(visible: boolean) => (
        <div className={gift.split}>
          <div>
            <h2 className={`${gift.display} ${styles.areaTitle}`}>{area.title}</h2>
            {area.intro && <p className={gift.lead}>{area.intro}</p>}
          </div>
          <div>
            <Stat value={kronerStat(area.amount, locale)} start={visible} />

            <ul className={`${styles.shares} ${styles.amounts}`}>
              {area.slices.map((slice, i) => (
                <ShareBar
                  key={slice.label}
                  label={slice.label}
                  outlined={slice.pending}
                  value={Math.round(slice.amount)}
                  format={(n) => kroner(n, locale)}
                  width={slice.amount / largest}
                  index={i}
                  start={visible}
                />
              ))}
            </ul>
          </div>
        </div>
      )}
    </Slide>
  );
};

/** Shares of the year's giving; more than six recipients end in "other" */
const WhereSlide: React.FC<{
  slices: { label: string; amount: number }[];
  locale: ReportLocale;
}> = ({ slices, locale }) => {
  const t = ui[locale];
  const shown =
    slices.length > 6
      ? [
          ...slices.slice(0, 5),
          { label: t.other, amount: slices.slice(5).reduce((sum, s) => sum + s.amount, 0) },
        ]
      : slices;
  const percentages = wholePercentages(shown.map((s) => s.amount));
  const largest = Math.max(...percentages, 1);
  return (
    <Slide>
      {(visible: boolean) => (
        <div className={gift.split}>
          <h2 className={`${gift.display} ${styles.whereTitle}`}>{t.whereTitle}</h2>
          <ul className={styles.shares}>
            {shown.map((slice, i) => (
              <ShareBar
                key={slice.label}
                label={slice.label}
                value={percentages[i]}
                width={percentages[i] / largest}
                index={i}
                start={visible}
              />
            ))}
          </ul>
        </div>
      )}
    </Slide>
  );
};

const BAR_STAGGER_MS = 180;
const BAR_FILL_MS = 1100;

/** A name over its bar; the bars fill one after the other, each with its number counting along */
const ShareBar: React.FC<{
  label: string;
  value: number;
  format?: (value: number) => string;
  /** Not distributed yet */
  outlined?: boolean;
  /** Of the longest bar: 0 to 1 */
  width: number;
  index: number;
  start: boolean;
}> = ({ label, value, format = (n) => `${n} %`, outlined = false, width, index, start }) => {
  const [filling, setFilling] = useState(false);
  useEffect(() => {
    if (!start) return;
    const timer = setTimeout(() => setFilling(true), 250 + index * BAR_STAGGER_MS);
    return () => clearTimeout(timer);
  }, [start, index]);
  const count = useCountUp(value, filling, BAR_FILL_MS);
  return (
    <li>
      <span className={styles.shareLabel}>{label}</span>
      <span className={styles.shareRow}>
        <span
          className={styles.shareBar}
          data-filled={filling}
          data-outlined={outlined}
          style={{ "--share": width } as React.CSSProperties}
          aria-hidden
        />
        <span className={styles.shareNumber} aria-hidden>
          {format(count)}
        </span>
        <span className={styles.hidden}>{format(value)}</span>
      </span>
    </li>
  );
};

const PartSlides: React.FC<{
  part: ReportPart;
  year: number;
  /** The whole year went to this one recipient */
  everything: boolean;
  /** The one the donor gave most to: all its slides. The others get a short version */
  full: boolean;
  locale: ReportLocale;
}> = ({ part, year, everything, full, locale }) => {
  const t = ui[locale];
  if (part.kind === "fund") {
    return (
      <>
        <FundSlide part={part} year={year} everything={everything} locale={locale} />
        {fundStory[locale].slice(0, full ? undefined : SHORT_FUND_EXAMPLES).map((chapter, i) => (
          <StoryChapter key={chapter._key} chapter={chapter} dark={i % 2 === 1} />
        ))}
      </>
    );
  }
  const content = findRecipient(part.recipient);
  const story = content?.story?.[locale];
  const short = story && shortStory(story);
  // The same order for every intervention, with a figure or without
  return (
    <>
      {part.kind === "figure" ? (
        <FigureSlide part={part} locale={locale} />
      ) : (
        <AmountSlide
          heading={partTitle(part, locale)}
          amount={part.amount}
          text={content?.about?.[locale] ?? t.unknown(part.recipient)}
          note={story ? undefined : t.noFigure}
          expected={part.expectedAmount}
          locale={locale}
        />
      )}
      {!full && short && <StoryChapter chapter={short} dark={false} />}
      {full && story && (
        // The picture slide is dark between two light ones
        <>
          {story.why && <StoryChapter chapter={story.why} dark={false} />}
          {story.how && <StoryChapter chapter={story.how} dark={!!story.how.image} />}
          {story.proof && <StoryChapter chapter={story.proof} dark={false} />}
        </>
      )}
    </>
  );
};

/**
 * The standard first slide of an intervention with a figure, after the gift card's "Gaven din
 * beskytter": the estimate as one sentence around a big number, and one square per unit. Under
 * one unit it is the share of one, of 100 squares.
 */
const FigureSlide: React.FC<{ part: ReportPart; locale: ReportLocale }> = ({ part, locale }) => {
  const t = ui[locale];
  const figure = findRecipient(part.recipient)?.figure;
  const shown = displayFigure(part);
  const whole = shown.type === "units";
  const units = whole ? shown.value : shown.percent;
  const unit = whole ? unitText(part, units, locale) : "%";
  const perSquare = Math.max(1, Math.ceil(units / MAX_SQUARES));
  const squares = whole ? Math.ceil(units / perSquare) : 100;
  return (
    <Slide className={gift.impact} dark>
      {(visible: boolean) => (
        // Without squares the text goes under the number, not alone in a column of its own
        <div className={figure?.withoutSquares ? styles.figureAlone : gift.split}>
          <div>
            <p className={gift.lead}>{(whole && figure?.lead[locale]) || t.shareLead}</p>
            <FigureNumber value={units} unit={unit} start={visible} locale={locale} />
            <p className={gift.lead}>{(whole ? figure?.rest : figure?.shareOf)?.[locale]}</p>
          </div>
          <div>
            {!figure?.withoutSquares && (
              <div className={gift.chart} aria-hidden>
                <div className={`${gift.squares} ${styles.figureSquares}`}>
                  {Array.from({ length: squares }, (_, i) => (
                    <span
                      key={i}
                      className={whole || i < units ? gift.square : styles.emptySquare}
                      style={{ animationDelay: `${300 + Math.min(i, 40) * 60}ms` }}
                    />
                  ))}
                </div>
                {perSquare > 1 && (
                  <span className={gift.statLabel}>{t.perSquare(`${perSquare} ${unit}`)}</span>
                )}
              </div>
            )}
            <p className={gift.chapterBody}>
              {t.withAmount(kroner(part.amount, locale), part.recipient)}. {t.estimate}
              {part.amountWithoutFigure >= 1 &&
                ` ${t.withoutFigure(kroner(part.amountWithoutFigure, locale))}`}
              {part.expectedAmount >= 1 && ` ${t.expected(kroner(part.expectedAmount, locale))}`}
            </p>
          </div>
        </div>
      )}
    </Slide>
  );
};

/** The number with its unit beside it: "64 barn" */
const FigureNumber: React.FC<{
  value: number;
  unit: string;
  start: boolean;
  locale: ReportLocale;
}> = ({ value, unit, start, locale }) => {
  const count = useCountUp(value, start, 1400);
  const percent = unit === "%";
  const text = (n: number) => `${formatNumber(n, 0, numberLocale(locale))}${percent ? " %" : ""}`;
  return (
    <p className={styles.figure}>
      <span className={styles.hidden}>
        {value} {unit}
      </span>
      <span className={styles.figureNumber} aria-hidden>
        <Counting now={text(count)} final={text(value)} />
      </span>
      {!percent && (
        <span className={styles.figureUnit} aria-hidden>
          {unit}
        </span>
      )}
    </p>
  );
};

/**
 * Smart fordeling: what it is, before examples of what it has supported. There is no figure for a
 * single gift, and the amount has been on the slides before this one.
 */
const FundSlide: React.FC<{
  part: ReportPart;
  year: number;
  everything: boolean;
  locale: ReportLocale;
}> = ({ part, year, everything, locale }) => {
  const t = ui[locale];
  return (
    <Slide dark>
      <div className={styles.fund}>
        <h2 className={gift.display}>
          {everything && <>{t.allWentTo} </>}
          <span className={styles.fundName}>{t.fundTitle}</span>
        </h2>
        <div className={styles.fundText}>
          <p>{t.fundText(year)}</p>
          <p>{t.fundFlexible}</p>
        </div>
        <p className={styles.fundExamples}>{t.fundExamples}</p>
        {part.expectedAmount >= 1 && (
          <p className={styles.note}>{t.expected(kroner(part.expectedAmount, locale))}</p>
        )}
      </div>
    </Slide>
  );
};

/** Money without a figure: the amount and what it goes to */
const AmountSlide: React.FC<{
  heading: string;
  amount: number;
  text: string;
  note?: string;
  expected?: number;
  locale: ReportLocale;
  dark?: boolean;
}> = ({ heading, amount, text, note, expected = 0, locale, dark }) => (
  <Slide dark={dark}>
    {(visible: boolean) => (
      <div className={gift.split}>
        <div>
          <h2 className={gift.chapterTitle}>{heading}</h2>
          <p className={gift.chapterBody}>{text}</p>
          {note && <p className={styles.note}>{note}</p>}
        </div>
        <div>
          <Stat
            value={kronerStat(amount, locale)}
            label={expected >= 1 ? ui[locale].expected(kroner(expected, locale)) : undefined}
            start={visible}
            large
          />
        </div>
      </div>
    )}
  </Slide>
);

/** A title in the middle of a sentence: "myggnett mot malaria", but still "A-vitamintilskudd" */
const inSentence = (title: string) =>
  title[1] === "-" ? title : title[0].toLowerCase() + title.slice(1);

const MoreSlide: React.FC<{ parts: ReportPart[]; locale: ReportLocale }> = ({ parts, locale }) => (
  <Slide>
    <div className={gift.split}>
      <div>
        <h2 className={gift.chapterTitle}>{ui[locale].more}</h2>
      </div>
      <ul className={styles.more}>
        {parts.map((part) => {
          if (part.kind !== "figure") {
            return (
              <li key={part.recipient}>
                {partTitle(part, locale)}
                <span>{kroner(part.amount, locale)}</span>
              </li>
            );
          }
          const shown = displayFigure(part);
          const figure = findRecipient(part.recipient)?.figure;
          return (
            <li key={`${part.recipient}${part.unit}`}>
              {shown.type === "units"
                ? `${formatNumber(shown.value, 0, numberLocale(locale))} ${unitText(part, shown.value, locale)}`
                : `${shown.percent} % ${figure?.shareOf[locale] ?? part.unit}`}
              {/* "346 barn" says too little without what for */}
              {shown.type === "units" && figure && ` (${inSentence(partTitle(part, locale))})`}
              <span>{kroner(part.amount, locale)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  </Slide>
);

/** Thanks; asks for a monthly donation only when we know the donor doesn't have one */
const ClosingSlide: React.FC<{
  locale: ReportLocale;
  hasRecurringAgreement: boolean | null;
}> = ({ locale, hasRecurringAgreement }) => {
  const [, setWidgetContext] = useContext(WidgetContext);
  const t = ui[locale];
  return (
    <Slide className={gift.closing} dark>
      <div className={gift.split}>
        <h2 className={gift.display}>{t.thanks}</h2>
        {hasRecurringAgreement === false ? (
          <div>
            <p className={gift.lead}>{t.thanksText}</p>
            <div className={gift.buttons}>
              <EffektButton
                variant={EffektButtonVariant.SECONDARY}
                onClick={() =>
                  setWidgetContext({
                    open: true,
                    prefilled: null,
                    prefilledSum: null,
                    prefilledRecurring: RecurringDonation.RECURRING,
                  })
                }
              >
                {t.recurring}
              </EffektButton>
            </div>
          </div>
        ) : (
          hasRecurringAgreement && <p className={gift.lead}>{t.thanksRecurring}</p>
        )}
      </div>
    </Slide>
  );
};
