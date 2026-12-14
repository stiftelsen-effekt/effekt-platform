/**
 * Giverreisen: the scoring behind the values quiz on "Hvordan gi".
 *
 * Plain functions without React, so the rules can be read, tested and tuned on their own. The
 * texts and the points each answer gives live in content.ts; this file turns answers into a split
 * between the recommended organizations, and the split into what the donation widget expects.
 *
 * Every organization the quiz can suggest is on Gi Effektivt's recommended list, so whatever the
 * donor answers, the money goes to an effective organization. The answers only decide the mix:
 * - how much goes to animals and climate is decided by the two questions about them alone, and
 *   "no" to either means none at all;
 * - within each cause area, the answers' points pick the organizations;
 * - a heart cause ("hjertesak") gets a fixed part of global health, since giving to what moves
 *   you tends to mean giving more, and for longer;
 * - an efficiency seeker gets Gi Effektivt's standard split ("Smart fordeling") everywhere;
 * - only organizations the donation widget takes donations for are suggested (WidgetOptions).
 */

/** The organizations the quiz can suggest */
export const ORG_KEYS = [
  "AMF",
  "MC",
  "HKI",
  "NI",
  "GD",
  "GDMB",
  "AGF",
  "THL",
  "GFI",
  "CATF",
] as const;
export type OrgKey = (typeof ORG_KEYS)[number];

/** The abbreviation in the API (Organizations.abbriv), where it is not the key itself */
const ORG_ABBREVIATIONS: Partial<Record<OrgKey, string>> = { GDMB: "GD MB" };
export const abbreviationOf = (org: OrgKey): string => ORG_ABBREVIATIONS[org] ?? org;

export const CAUSE_KEYS = ["health", "animals", "climate"] as const;
export type CauseKey = (typeof CAUSE_KEYS)[number];

/** What the donor cares about, used to explain the suggestion back to them */
export type ValueKey =
  | "lives"
  | "autonomy"
  | "evidence"
  | "suffering"
  | "future"
  | "impartial"
  | "systemic"
  | "trust"
  | "effect";

export const ORG_CAUSE: Record<OrgKey, CauseKey> = {
  AMF: "health",
  MC: "health",
  HKI: "health",
  NI: "health",
  GD: "health",
  GDMB: "health",
  AGF: "health",
  THL: "animals",
  GFI: "animals",
  CATF: "climate",
};

/** What an answer adds. Points are relative: only their proportions matter. */
export type Effects = {
  /** Only the questions about animals and climate set these (see content.test.ts) */
  causes?: Partial<Record<CauseKey, number>>;
  orgs?: Partial<Record<OrgKey, number>>;
  values?: ValueKey[];
  /** The donor's heart cause: these organizations get a fixed part of global health */
  heart?: OrgKey[];
  /** The donor gives the same whatever the cause, as long as the money does the most good */
  efficient?: boolean;
};

/**
 * The starting point before any answer: global health, where the evidence is strongest and
 * Gi Effektivt's own recommendations are deepest. Animals and climate only come in when the donor
 * asks for them; "like mye som menneskers lidelse" (60) then means half and half.
 */
export const BASE_CAUSE_POINTS: Record<CauseKey, number> = { health: 60, animals: 0, climate: 0 };
export const BASE_ORG_POINTS: Record<OrgKey, number> = {
  AMF: 3,
  MC: 3,
  HKI: 2,
  NI: 2,
  GD: 1,
  GDMB: 0,
  AGF: 2,
  THL: 2,
  GFI: 2,
  CATF: 1,
};

/**
 * Gi Effektivt's standard split per cause area, what the widget calls "Smart fordeling"
 * (Organizations.std_percentage_share). Given to the efficiency seeker.
 */
export const STANDARD_SPLIT: Record<CauseKey, Partial<Record<OrgKey, number>>> = {
  health: { AGF: 100 },
  animals: { THL: 50, GFI: 50 },
  climate: { CATF: 100 },
};

/** The heart cause's part of the global health share */
export const HEART_SHARE = 0.4;
/** At most this many organizations in all, so the suggestion stays easy to take in */
export const MAX_ORGS = 4;
/** At most this many within global health */
export const MAX_HEALTH_ORGS = 3;
/**
 * Organizations under this share of the total are left out, and what they had goes to the others
 * in the same cause area. Never the only organization in a cause area the donor asked for, and
 * never the heart cause.
 */
export const MIN_ORG_PERCENT = 10;

export type Scores = {
  causes: Record<CauseKey, number>;
  orgs: Record<OrgKey, number>;
  values: Record<ValueKey, number>;
  /** Per organization: the value behind the answer that gave it the most points */
  reasons: Partial<Record<OrgKey, ValueKey>>;
  heart: OrgKey[];
  efficient: boolean;
};

export const emptyValues = (): Record<ValueKey, number> => ({
  lives: 0,
  autonomy: 0,
  evidence: 0,
  suffering: 0,
  future: 0,
  impartial: 0,
  systemic: 0,
  trust: 0,
  effect: 0,
});

/** Adds up the effects of every chosen answer on top of the starting points */
export const scoreAnswers = (effects: Effects[]): Scores => {
  const causes = { ...BASE_CAUSE_POINTS };
  const orgs = { ...BASE_ORG_POINTS };
  const values = emptyValues();
  const reasons: Partial<Record<OrgKey, ValueKey>> = {};
  const strongest: Partial<Record<OrgKey, number>> = {};
  let heart: OrgKey[] = [];
  let efficient = false;
  for (const effect of effects) {
    for (const [key, points] of Object.entries(effect.causes ?? {}) as [CauseKey, number][]) {
      causes[key] = Math.max(0, causes[key] + points);
    }
    for (const [key, points] of Object.entries(effect.orgs ?? {}) as [OrgKey, number][]) {
      orgs[key] = Math.max(0, orgs[key] + points);
      const value = effect.values?.[0];
      // On a tie the earlier answer keeps its place
      if (value && points > (strongest[key] ?? 0)) {
        strongest[key] = points;
        reasons[key] = value;
      }
    }
    for (const value of effect.values ?? []) values[value] += 1;
    if (effect.heart) heart = [...effect.heart];
    if (effect.efficient) efficient = true;
  }
  return { causes, orgs, values, reasons, heart: efficient ? [] : heart, efficient };
};

/**
 * Rounds shares to whole percentages that add up to exactly `total` (largest remainder method),
 * so the split the donor sees is the split the widget gets.
 */
export const roundToTotal = <K extends string>(
  shares: Partial<Record<K, number>>,
  total = 100,
): Partial<Record<K, number>> => {
  const entries = (Object.entries(shares) as [K, number][]).filter(([, v]) => v > 0);
  const sum = entries.reduce((acc, [, v]) => acc + v, 0);
  if (sum <= 0 || entries.length === 0) return {};
  const exact = entries.map(([k, v]) => ({ k, exact: (v / sum) * total }));
  const floored = exact.map((e) => ({ ...e, value: Math.floor(e.exact) }));
  let missing = total - floored.reduce((acc, e) => acc + e.value, 0);
  // Biggest remainders first; on a tie the bigger share, then the order given, wins
  const order = [...floored].sort(
    (a, b) => b.exact - b.value - (a.exact - a.value) || b.exact - a.exact,
  );
  for (const e of order) {
    if (missing <= 0) break;
    e.value += 1;
    missing -= 1;
  }
  const result: Partial<Record<K, number>> = {};
  for (const e of floored) if (e.value > 0) result[e.k] = e.value;
  return result;
};

export type OrgShares = Partial<Record<OrgKey, number>>;

/** Highest points first; on equal points the order in ORG_KEYS wins */
const byPoints = (scores: Scores) => (a: OrgKey, b: OrgKey) =>
  scores.orgs[b] - scores.orgs[a] || ORG_KEYS.indexOf(a) - ORG_KEYS.indexOf(b);

/** Shares within one cause area (fractions summing to 1) */
type Within = Partial<Record<OrgKey, number>>;

/** The standard split of a cause area, among the organizations that can be given to */
const fromStandard = (cause: CauseKey, can: (org: OrgKey) => boolean): Within => {
  const split = (Object.entries(STANDARD_SPLIT[cause]) as [OrgKey, number][]).filter(([org]) =>
    can(org),
  );
  const total = split.reduce((acc, [, v]) => acc + v, 0);
  return total > 0 ? Object.fromEntries(split.map(([org, v]) => [org, v / total])) : {};
};

/**
 * Global health with room for `slots` organizations: the heart cause first, then the
 * organizations with the most points. The heart cause gets HEART_SHARE as its own, and the rest
 * is shared by points, the heart cause included.
 */
const healthSplit = (scores: Scores, slots: number, can: (org: OrgKey) => boolean): Within => {
  const heart = scores.heart.filter((o) => ORG_CAUSE[o] === "health" && can(o)).slice(0, slots);
  const others = ORG_KEYS.filter(
    (o) => ORG_CAUSE[o] === "health" && can(o) && !heart.includes(o) && scores.orgs[o] > 0,
  )
    .sort(byPoints(scores))
    .slice(0, slots - heart.length);
  const chosen = [...heart, ...others];
  const points = chosen.reduce((acc, o) => acc + scores.orgs[o], 0);
  const heartShare = heart.length === 0 ? 0 : others.length === 0 || points === 0 ? 1 : HEART_SHARE;
  const within: Within = {};
  for (const org of chosen) {
    const own = heart.includes(org) ? heartShare / heart.length : 0;
    const shared = points > 0 ? ((1 - heartShare) * scores.orgs[org]) / points : 0;
    within[org] = own + shared;
  }
  return within;
};

/**
 * Turns scores into whole percentages per organization (summing to 100):
 * 1. the cause areas get their share of the cause points;
 * 2. climate gets its one organization, animals the one with the most points (or the standard
 *    split for an efficiency seeker), and global health the rest of the MAX_ORGS places;
 * 3. organizations under MIN_ORG_PERCENT are dropped (see there), and the rest is rounded.
 * Only the `available` organizations are suggested (those the widget takes donations for); a
 * cause area with none of them left gives its share to the others.
 */
export const recommend = (scores: Scores, available: readonly OrgKey[] = ORG_KEYS): OrgShares => {
  const can = (org: OrgKey) => available.includes(org);
  const within: Partial<Record<CauseKey, Within>> = {};
  const wanted = CAUSE_KEYS.filter((c) => scores.causes[c] > 0);

  if (wanted.includes("climate")) within.climate = fromStandard("climate", can);
  if (wanted.includes("animals")) {
    const [top] = ORG_KEYS.filter((o) => ORG_CAUSE[o] === "animals" && can(o)).sort(
      byPoints(scores),
    );
    within.animals = scores.efficient ? fromStandard("animals", can) : top ? { [top]: 1 } : {};
  }
  if (wanted.includes("health")) {
    const used = Object.values(within).reduce((acc, w) => acc + Object.keys(w ?? {}).length, 0);
    const slots = Math.max(1, Math.min(MAX_HEALTH_ORGS, MAX_ORGS - used));
    const standard = scores.efficient ? fromStandard("health", can) : {};
    within.health = Object.keys(standard).length > 0 ? standard : healthSplit(scores, slots, can);
  }

  const active = wanted.filter((c) => Object.keys(within[c] ?? {}).length > 0);
  const causeTotal = active.reduce((acc, c) => acc + scores.causes[c], 0);
  const raw: Record<string, number> = {};
  for (const cause of active) {
    const causeShare = scores.causes[cause] / causeTotal;
    for (const [org, share] of Object.entries(within[cause] ?? {})) {
      if (share > 0) raw[org] = causeShare * share;
    }
  }
  return dropSmall(raw as OrgShares, scores.heart.filter(can));
};

/** Removes the shares under MIN_ORG_PERCENT (smallest first) and rounds the rest to 100 */
const dropSmall = (raw: OrgShares, heart: OrgKey[]): OrgShares => {
  const shares: Record<string, number> = { ...raw };
  for (;;) {
    const total = Object.values(shares).reduce((acc, v) => acc + v, 0);
    const keys = Object.keys(shares) as OrgKey[];
    const sameCause = (org: OrgKey) =>
      keys.filter((k) => k !== org && ORG_CAUSE[k] === ORG_CAUSE[org]);
    const candidates = keys
      .filter((org) => !heart.includes(org) && sameCause(org).length > 0)
      // Smallest first; on a tie the one later in ORG_KEYS goes
      .sort((a, b) => shares[a] - shares[b] || ORG_KEYS.indexOf(b) - ORG_KEYS.indexOf(a));
    const smallest = candidates[0];
    if (!smallest || (shares[smallest] / total) * 100 >= MIN_ORG_PERCENT) break;
    const rest = sameCause(smallest);
    const restTotal = rest.reduce((acc, k) => acc + shares[k], 0);
    for (const k of rest) {
      shares[k] +=
        restTotal > 0 ? (shares[smallest] * shares[k]) / restTotal : shares[smallest] / rest.length;
    }
    delete shares[smallest];
  }
  return roundToTotal(shares as OrgShares);
};

/**
 * Sets one organization's share and spreads the difference over the others in proportion to
 * their current shares, so the total stays 100. Used by the sliders on the result page.
 */
export const rebalance = (shares: OrgShares, changed: OrgKey, newValue: number): OrgShares => {
  const value = Math.min(100, Math.max(0, Math.round(newValue)));
  const others = (Object.keys(shares) as OrgKey[]).filter((k) => k !== changed);
  if (others.length === 0) return { [changed]: 100 };
  const othersTotal = others.reduce((acc, k) => acc + (shares[k] ?? 0), 0);
  const remaining = 100 - value;
  const next: Record<string, number> = {};
  for (const k of others) {
    // When the others are all at 0, they share what is left equally
    next[k] =
      othersTotal > 0 ? ((shares[k] ?? 0) / othersTotal) * remaining : remaining / others.length;
  }
  const rounded = roundToTotal(next as OrgShares, remaining);
  const result: OrgShares = {};
  // Keep every organization in the list (also at 0 %), in the original order
  for (const k of Object.keys(shares) as OrgKey[]) {
    result[k] = k === changed ? value : (rounded[k] ?? 0);
  }
  return result;
};

/** The shares grouped by cause area: the cause area's total, and each organization's share of it */
export const byCause = (shares: OrgShares) =>
  CAUSE_KEYS.map((cause) => {
    const orgs = (Object.entries(shares) as [OrgKey, number][]).filter(
      ([org, share]) => ORG_CAUSE[org] === cause && share > 0,
    );
    return { cause, percent: orgs.reduce((acc, [, s]) => acc + s, 0), orgs };
  }).filter((c) => c.percent > 0);

/** Database ids for the organizations and cause areas, looked up from the API's cause areas */
export type IdMap = {
  causes: Record<CauseKey, number>;
  orgs: Record<OrgKey, number>;
};

/**
 * The ids in the local test data (apps/api/prisma/devdata/reference.ts), which mirror production.
 * Only used when the cause areas could not be read from the API.
 */
export const FALLBACK_IDS: IdMap = {
  causes: { health: 1, animals: 2, climate: 3 },
  orgs: { AGF: 1, HKI: 3, NI: 4, MC: 5, AMF: 6, GD: 7, GDMB: 8, THL: 13, GFI: 14, CATF: 16 },
};

type ApiCauseArea = {
  id: number;
  name: string;
  isActive?: boolean;
  organizations: {
    id: number;
    abbreviation?: string | null;
    isActive?: boolean;
    standardShare?: number | null;
  }[];
};

/** What the donation widget can take, read from the same cause areas it shows */
export type WidgetOptions = {
  ids: IdMap;
  /** The organizations the widget takes donations for: active, in an active cause area */
  available: OrgKey[];
  /** The widget's standard split ("Smart fordeling") per cause area id: organization id → percent */
  standard: Record<number, Record<number, number>>;
};

/** While the cause areas load, or if the API does not answer */
export const FALLBACK_OPTIONS: WidgetOptions = {
  ids: FALLBACK_IDS,
  available: [...ORG_KEYS],
  standard: {},
};

/**
 * Finds the ids by organization abbreviation in the cause areas the widget reads, which of the
 * organizations can be given to, and the standard split of each cause area. An organization the
 * API doesn't list keeps its fallback id and is left out of the suggestions.
 */
export const readWidgetOptions = (causeAreas: ApiCauseArea[]): WidgetOptions => {
  const ids: IdMap = { causes: { ...FALLBACK_IDS.causes }, orgs: { ...FALLBACK_IDS.orgs } };
  const available: OrgKey[] = [];
  for (const org of ORG_KEYS) {
    const abbreviation = abbreviationOf(org).toUpperCase();
    const matches = (o: { abbreviation?: string | null }) =>
      o.abbreviation?.toUpperCase() === abbreviation;
    const area = causeAreas.find((a) => a.organizations.some(matches));
    const found = area?.organizations.find(matches);
    if (!area || !found) continue;
    ids.orgs[org] = found.id;
    ids.causes[ORG_CAUSE[org]] = area.id;
    if (area.isActive !== false && found.isActive !== false) available.push(org);
  }
  const standard = Object.fromEntries(
    causeAreas.map((area) => [
      area.id,
      Object.fromEntries(
        area.organizations
          .filter((o) => o.isActive !== false && (o.standardShare ?? 0) > 0)
          .map((o) => [o.id, o.standardShare as number]),
      ),
    ]),
  );
  return { ids, available, standard };
};

/** The widget's prefilled distribution (WidgetPane's PrefilledDistribution), in percent */
export type Prefilled = {
  causeAreaId: number;
  share: number;
  organizations: { organizationId: number; share: number }[];
}[];

/**
 * The split as the widget's prefilled distribution. A cause area whose split is exactly the
 * widget's standard split goes without organizations, which the widget reads as "Smart fordeling"
 * (usePrefilledDistribution): the donation then follows Gi Effektivt's standard split, also when
 * it changes later, as it does when the donor picks "Smart fordeling" in the widget.
 */
export const toPrefilled = (
  shares: OrgShares,
  ids: IdMap,
  standard: WidgetOptions["standard"] = {},
): Prefilled =>
  byCause(shares).map(({ cause, percent, orgs }) => {
    const causeAreaId = ids.causes[cause];
    const within = roundToTotal(Object.fromEntries(orgs) as OrgShares);
    const organizations = (Object.entries(within) as [OrgKey, number][]).map(([org, share]) => ({
      organizationId: ids.orgs[org],
      share,
    }));
    return {
      causeAreaId,
      share: percent,
      organizations: isStandard(organizations, standard[causeAreaId]) ? [] : organizations,
    };
  });

const isStandard = (
  organizations: { organizationId: number; share: number }[],
  standard: Record<number, number> | undefined,
) =>
  standard !== undefined &&
  Object.keys(standard).length === organizations.length &&
  organizations.every((o) => standard[o.organizationId] === o.share);

/**
 * The same distribution as a link (?distribution=), the format the widget already reads
 * (useQueryParamsPrefill): causeAreaId:share:orgId-share:orgId-share,…
 */
export const toDistributionParam = (prefilled: Prefilled): string =>
  prefilled
    .map((area) =>
      [
        area.causeAreaId,
        area.share,
        ...area.organizations.map((o) => `${o.organizationId}-${o.share}`),
      ].join(":"),
    )
    .join(",");

/** The donor's values, most chosen first */
export const topValues = (values: Record<ValueKey, number>, max = 3): ValueKey[] =>
  (Object.entries(values) as [ValueKey, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([k]) => k);

/**
 * The values behind the biggest shares, for "Du legger vekt på …", so the sentence explains the
 * split the donor sees. Falls back to the most chosen values when no answer moved the split.
 */
export const explain = (scores: Scores, shares: OrgShares, max = 3): ValueKey[] => {
  const result: ValueKey[] = [];
  const biggestFirst = (Object.entries(shares) as [OrgKey, number][]).sort((a, b) => b[1] - a[1]);
  for (const [org] of biggestFirst) {
    const value = scores.reasons[org];
    if (value && !result.includes(value)) result.push(value);
  }
  return result.length > 0 ? result.slice(0, max) : topValues(scores.values, max);
};

/**
 * Roughly what a yearly amount buys at one organization, given what one output costs. Rounded
 * down, since the estimates are uncertain and we would rather promise too little.
 */
export const outputsFor = (amount: number, percent: number, costPerOutput: number): number =>
  costPerOutput > 0 ? Math.floor((amount * percent) / 100 / costPerOutput) : 0;
