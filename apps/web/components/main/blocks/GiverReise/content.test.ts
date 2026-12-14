import { describe, expect, it } from "vitest";
import {
  EFFICIENT_OPTION,
  HEART_STEP,
  STEPS,
  activeSteps,
  effectsOf,
  offeredOptions,
  optionsOf,
  type Answers,
} from "./content";
import {
  MAX_HEALTH_ORGS,
  MAX_ORGS,
  MIN_ORG_PERCENT,
  ORG_CAUSE,
  ORG_KEYS,
  byCause,
  recommend,
  scoreAnswers,
  type OrgKey,
} from "./model";

const step = (id: string) => {
  const found = STEPS.find((s) => s.id === id);
  if (!found) throw new Error(`No step ${id}`);
  return found;
};
const ids = (id: string) => optionsOf(step(id)).map((o) => o.id);

/** Every answer a donor can give, to the steps whose answers change the split */
const everyAnswer = (): Answers[] => {
  const motives = ids("motivasjon");
  const motiveSets = [
    ...motives.map((a) => [a]),
    ...motives.flatMap((a, i) => motives.slice(i + 1).map((b) => [a, b])),
  ];
  const dilemma = step("dilemmaer");
  const dilemmaSets: string[][] =
    dilemma.kind === "dilemma"
      ? dilemma.pairs.reduce<string[][]>(
          (sets, pair) => sets.flatMap((set) => [pair.a.id, pair.b.id].map((id) => [...set, id])),
          [[]],
        )
      : [];
  const all: Answers[] = [];
  for (const motivasjon of motiveSets)
    for (const dammen of ids("dammen"))
      for (const hjertesak of ids(HEART_STEP))
        for (const dilemmaer of dilemmaSets)
          for (const dyr of ids("dyr"))
            for (const klima of ids("klima"))
              all.push({
                motivasjon,
                dammen: [dammen],
                [HEART_STEP]: [hjertesak],
                dilemmaer,
                dyr: [dyr],
                klima: [klima],
              });
  return all;
};

describe("every combination of answers", () => {
  const combinations = everyAnswer();

  it("covers the whole quiz", () => {
    // 15 motive pairs × 3 × 6 heart causes × 8 dilemma sets × 4 × 4
    expect(combinations.length).toBe(34560);
  });

  it("keeps to the rules of the suggestion", () => {
    for (const answers of combinations) {
      const scores = scoreAnswers(effectsOf(answers));
      const shares = recommend(scores);
      const entries = Object.entries(shares) as [OrgKey, number][];
      const causes = byCause(shares);
      const label = JSON.stringify(answers);

      expect(
        entries.reduce((acc, [, s]) => acc + s, 0),
        label,
      ).toBe(100);
      expect(entries.length, label).toBeLessThanOrEqual(MAX_ORGS);
      expect(causes.find((c) => c.cause === "health")?.orgs.length ?? 0).toBeLessThanOrEqual(
        MAX_HEALTH_ORGS,
      );

      // A no to animals or climate means none at all; anything else means some
      const has = (cause: string) => causes.some((c) => c.cause === cause);
      expect(has("animals"), label).toBe(answers.dyr[0] !== "dyr-ingen");
      expect(has("climate"), label).toBe(answers.klima[0] !== "klima-ikke");

      // Small shares only for the one organization of a cause area, or the heart cause
      for (const [org, share] of entries) {
        const alone = causes.find((c) => c.cause === ORG_CAUSE[org])?.orgs.length === 1;
        if (!alone && !scores.heart.includes(org)) {
          expect(share, `${org} in ${label}`).toBeGreaterThanOrEqual(MIN_ORG_PERCENT);
        }
      }

      // The heart cause is always in, and the efficiency seeker gets GiveWell's fund for health
      for (const org of scores.heart) expect(shares[org], `${org} in ${label}`).toBeGreaterThan(0);
      if (answers[HEART_STEP][0] === EFFICIENT_OPTION) {
        const health = entries.filter(([org]) => ORG_CAUSE[org] === "health").map(([o]) => o);
        expect(health, label).toEqual(["AGF"]);
      }
    }
  });
});

describe("the steps", () => {
  it("only lets the questions about animals and climate move money between cause areas", () => {
    for (const s of STEPS) {
      for (const option of optionsOf(s)) {
        if (option.effects?.causes) expect(["dyr", "klima"]).toContain(s.id);
      }
    }
  });

  it("leaves out a heart cause the widget doesn't take donations for", () => {
    const heart = step(HEART_STEP);
    if (heart.kind === "dilemma") throw new Error("The heart step is a choice");
    const withoutGdmb = ORG_KEYS.filter((o) => o !== "GDMB");
    expect(offeredOptions(heart, withoutGdmb).map((o) => o.id)).not.toContain("hjerte-modre");
    expect(offeredOptions(heart, ORG_KEYS)).toHaveLength(heart.options.length);
    // Malaria stays while one of its two organizations can be given to
    const withoutMc = ORG_KEYS.filter((o) => o !== "MC");
    expect(offeredOptions(heart, withoutMc).map((o) => o.id)).toContain("hjerte-malaria");
  });

  it("skips the questions about animals and climate when the widget has no organization there", () => {
    const healthOnly = ORG_KEYS.filter((o) => ORG_CAUSE[o] === "health");
    const ids = activeSteps({}, healthOnly).map((s) => s.id);
    expect(ids).not.toContain("dyr");
    expect(ids).not.toContain("klima");
    expect(activeSteps({}).map((s) => s.id)).toContain("klima");
    // Answers given there earlier don't count
    expect(effectsOf({ dyr: ["dyr-like-mye"] }, healthOnly).some((e) => e.causes)).toBe(false);
  });

  it("has unique option ids", () => {
    const all = STEPS.flatMap(optionsOf).map((o) => o.id);
    expect(new Set(all).size).toBe(all.length);
  });

  it("skips the dilemmas for an efficiency seeker, and ignores answers given there before", () => {
    const answers: Answers = {
      [HEART_STEP]: [EFFICIENT_OPTION],
      dilemmaer: ["kontanter", "sikkert", "eksperter"],
    };
    expect(activeSteps(answers).map((s) => s.id)).not.toContain("dilemmaer");
    expect(effectsOf(answers).some((e) => e.orgs?.GD)).toBe(false);
    expect(activeSteps({}).map((s) => s.id)).toContain("dilemmaer");
  });
});
