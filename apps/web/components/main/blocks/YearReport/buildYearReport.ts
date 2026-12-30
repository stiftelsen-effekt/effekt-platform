import type { Donation, DonationImpactEntry } from "../../../../models";
import { findRecipient, type CauseAreaKey, type ReportLocale } from "./content";

/**
 * Sorts a donor's year into what the year report can say about it (pure, no I/O). The input is what
 * Min Side already loads (minside.donations), which both the Norwegian and the Danish backend send
 * with `impact` entries, so the same rules work for both. Every krone ends up in exactly one part:
 *
 * - figure: an estimate exists ("63 bed nets")
 * - fund: Smart fordeling through the All Grants Fund, which has no estimate per donation
 * - described: another recipient without an estimate, e.g. animal welfare
 * - operations: support for our own work
 * - pending: not passed on to a recipient yet, or no figures yet
 */
export type ReportDonation = Pick<Donation, "sum" | "timestamp" | "impact"> & {
  /**
   * The cause area the donor chose, for money without `impact` entries yet. No backend sends it
   * today; without it, undistributed money is shown outside the cause areas.
   */
  causeArea?: CauseAreaKey;
};

export type ReportPart = {
  kind: "figure" | "fund" | "described" | "operations";
  /** The recipient as the backend names it, without "Forventet: " */
  recipient: string;
  /** null: a recipient we have no texts for; still shown, by name */
  causeArea: CauseAreaKey | null;
  amount: number;
  /** Only with kind "figure" */
  count: number | null;
  unit: string | null;
  /** Part of the amount that is planned for the recipient but not sent (Denmark) */
  expectedAmount: number;
  /** With kind "figure": part of the amount that has no estimate, and so isn't in `count` */
  amountWithoutFigure: number;
};

export type YearReport = {
  year: number;
  total: number;
  donations: number;
  /** Kroner per month, January first */
  months: number[];
  /** Largest first */
  parts: ReportPart[];
  pending: number;
  /** Largest first, without operations. `pending` is the part of `amount` not distributed yet */
  causeAreas: { key: CauseAreaKey | null; amount: number; pending: number }[];
};

const TIME_ZONE: Record<ReportLocale, string> = { no: "Europe/Oslo", dk: "Europe/Copenhagen" };
/** The Danish backend's prefix for money planned for a recipient but not sent yet */
const EXPECTED = /^Forventet:\s*/;

const yearAndMonth = (iso: string, locale: ReportLocale) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE[locale],
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date(iso));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month") };
};

const isOperations = (entry: DonationImpactEntry) =>
  entry.recipient === "Giv Effektivt" || /\bdrift\b/i.test(entry.organization ?? entry.recipient);

const isFund = (entry: DonationImpactEntry) =>
  /all grants fund/i.test(entry.organization ?? "") || /all grants fund/i.test(entry.recipient);

const kindOf = (entry: DonationImpactEntry): ReportPart["kind"] => {
  if (isOperations(entry)) return "operations";
  if (entry.count !== null && entry.count > 0 && entry.unit) return "figure";
  return isFund(entry) ? "fund" : "described";
};

/** The same recipient under any of its names */
const recipientKey = (name: string) => findRecipient(name)?.names[0] ?? name;

/** How many slides of its own a recipient's story has */
const storyLength = (part: ReportPart) => {
  const story = findRecipient(part.recipient)?.story?.no;
  return [story?.why, story?.how, story?.proof].filter(Boolean).length;
};

/**
 * Largest first. Equal amounts (many donors split evenly) must not depend on the order in the data:
 * first those with at least one whole unit to show, then those with most to tell, then by name.
 */
const byAmount = (a: ReportPart, b: ReportPart) =>
  Math.round(b.amount) - Math.round(a.amount) ||
  Number((b.count ?? 0) >= 1) - Number((a.count ?? 0) >= 1) ||
  storyLength(b) - storyLength(a) ||
  a.recipient.localeCompare(b.recipient);

/**
 * A recipient can have a figure for some gifts and not for others. That is one part, not two: the
 * figure, and how much of the amount it leaves out.
 */
const joinWithoutFigure = (parts: ReportPart[]) => {
  const figureOf = (part: ReportPart) =>
    parts.find(
      (p) => p.kind === "figure" && recipientKey(p.recipient) === recipientKey(part.recipient),
    );
  return parts.filter((part) => {
    const figure = part.kind === "described" ? figureOf(part) : undefined;
    if (!figure) return true;
    figure.amount += part.amount;
    figure.amountWithoutFigure += part.amount;
    figure.expectedAmount += part.expectedAmount;
    return false;
  });
};

export function buildYearReport(
  donations: ReportDonation[],
  year: number,
  locale: ReportLocale,
): YearReport {
  const months = Array<number>(12).fill(0);
  const parts = new Map<string, ReportPart>();
  const pendingByArea = new Map<CauseAreaKey, number>();
  let total = 0;
  let count = 0;

  for (const donation of donations) {
    const at = yearAndMonth(donation.timestamp, locale);
    if (at.year !== year) continue;
    const sum = Number(donation.sum);
    total += sum;
    count += 1;
    months[at.month - 1] += sum;

    if (donation.causeArea) {
      const left = (donation.impact ?? []).reduce((rest, entry) => rest - entry.amount, sum);
      const before = pendingByArea.get(donation.causeArea) ?? 0;
      pendingByArea.set(donation.causeArea, before + left);
    }

    for (const entry of donation.impact ?? []) {
      const kind = kindOf(entry);
      const recipient = entry.recipient.replace(EXPECTED, "");
      // The unit is part of the key: one recipient can have two kinds of output
      // The fund is one part however it was given to, so its slides come once
      const key =
        kind === "fund"
          ? kind
          : `${kind}|${recipientKey(recipient)}|${kind === "figure" ? entry.unit : ""}`;
      const part = parts.get(key) ?? {
        kind,
        recipient,
        causeArea: kind === "fund" ? "health" : (findRecipient(recipient)?.causeArea ?? null),
        amount: 0,
        count: kind === "figure" ? 0 : null,
        unit: kind === "figure" ? entry.unit : null,
        expectedAmount: 0,
        amountWithoutFigure: 0,
      };
      part.amount += entry.amount;
      if (part.count !== null) part.count += entry.count ?? 0;
      if (EXPECTED.test(entry.recipient)) part.expectedAmount += entry.amount;
      parts.set(key, part);
    }
  }

  const sorted = joinWithoutFigure(Array.from(parts.values())).sort(byAmount);
  const areas = new Map<CauseAreaKey | null, number>();
  for (const part of sorted) {
    if (part.kind === "operations") continue;
    areas.set(part.causeArea, (areas.get(part.causeArea) ?? 0) + part.amount);
  }
  for (const [area, amount] of Array.from(pendingByArea)) {
    if (amount >= 1) areas.set(area, (areas.get(area) ?? 0) + amount);
    else pendingByArea.delete(area);
  }
  const pending = total - sorted.reduce((sum, p) => sum + p.amount, 0);
  return {
    year,
    total,
    donations: count,
    months,
    parts: sorted,
    // Under a krone is rounding in the shares, not money on its way
    pending: pending >= 1 ? pending : 0,
    causeAreas: Array.from(areas)
      .map(([key, amount]) => ({ key, amount, pending: (key && pendingByArea.get(key)) || 0 }))
      .sort((a, b) => b.amount - a.amount),
  };
}

/**
 * How an estimated count is shown. Whole units, rounded down so the report never promises more
 * than the estimate; under one unit, the share of one ("15 % of a vaccination") instead of 0.
 */
export const displayCount = (
  count: number,
): { type: "units"; value: number } | { type: "share"; percent: number } =>
  // The small addition absorbs floating point sums such as 2.9999999999
  count + 1e-6 >= 1
    ? { type: "units", value: Math.floor(count + 1e-6) }
    : { type: "share", percent: Math.max(1, Math.floor(count * 100)) };

/** Whole percentages that add up to 100 (largest remainder), for amounts that do */
export function wholePercentages(amounts: number[]): number[] {
  const total = amounts.reduce((a, b) => a + b, 0);
  if (total <= 0) return amounts.map(() => 0);
  const exact = amounts.map((a) => (a / total) * 100);
  const floors = exact.map(Math.floor);
  const missing = 100 - floors.reduce((a, b) => a + b, 0);
  const byRemainder = exact
    .map((value, i) => ({ i, remainder: value - floors[i] }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { i } of byRemainder.slice(0, missing)) floors[i] += 1;
  return floors;
}

/**
 * A part's number as donors read it. One output of the vitamin A programme is a child reached for a
 * year, with both doses (GiveWell's "cost per person under age five reached"), not one dose.
 */
export const displayFigure = (part: ReportPart) => displayCount(part.count ?? 0);

/** The intervention the donor gave most to, of those with more than one slide to show */
export const mainPart = (report: YearReport): ReportPart | undefined =>
  report.parts.find(
    (p) =>
      p.kind === "figure" ||
      p.kind === "fund" ||
      (p.kind === "described" && !!findRecipient(p.recipient)?.story),
  );

/** Recipients with slides of their own, besides Smart fordeling */
const MAX_OWN_SLIDES = 3;

/**
 * The parts that get slides of their own; the rest share one. The largest do, with a figure or
 * without, so a small gift never takes more room than a larger one. Smart fordeling always does,
 * and with several cause areas so does the largest in each, so none is only a list.
 */
export const partsWithSlides = (report: YearReport, severalAreas: boolean): ReportPart[] => {
  const parts = report.parts.filter((p) => p.kind !== "operations");
  const largest = parts.filter((p) => p.kind !== "fund").slice(0, MAX_OWN_SLIDES);
  return parts.filter(
    (p) =>
      p.kind === "fund" ||
      largest.includes(p) ||
      (severalAreas && p === parts.find((other) => other.causeArea === p.causeArea)),
  );
};
