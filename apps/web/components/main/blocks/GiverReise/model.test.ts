import { describe, expect, it } from "vitest";
import { STEPS, optionsOf } from "./content";
import {
  FALLBACK_IDS,
  HEART_SHARE,
  MAX_HEALTH_ORGS,
  MAX_ORGS,
  MIN_ORG_PERCENT,
  ORG_CAUSE,
  ORG_KEYS,
  byCause,
  explain,
  outputsFor,
  readWidgetOptions,
  rebalance,
  recommend,
  roundToTotal,
  scoreAnswers,
  toDistributionParam,
  toPrefilled,
  topValues,
  type Effects,
  type OrgShares,
} from "./model";

const sum = (shares: OrgShares) => Object.values(shares).reduce((a, b) => a + (b ?? 0), 0);

/** The effects of the options with these ids, wherever they are in the quiz */
const pick = (...ids: string[]): Effects[] => {
  const options = STEPS.flatMap(optionsOf);
  return ids.map((id) => {
    const found = options.find((o) => o.id === id);
    if (!found) throw new Error(`No option ${id}`);
    return found.effects ?? {};
  });
};

describe("roundToTotal", () => {
  it("rounds to whole percentages that add up to 100", () => {
    const result = roundToTotal({ a: 1, b: 1, c: 1 });
    expect(sum(result as OrgShares)).toBe(100);
    expect(Object.values(result).sort()).toEqual([33, 33, 34]);
  });

  it("drops zero shares and handles an empty input", () => {
    expect(roundToTotal({ a: 0, b: 2 })).toEqual({ b: 100 });
    expect(roundToTotal({})).toEqual({});
  });

  it("rounds to another total", () => {
    expect(sum(roundToTotal({ a: 1, b: 2 }, 60) as OrgShares)).toBe(60);
  });
});

describe("recommend", () => {
  it("suggests global health only when the donor skips animals and climate", () => {
    const shares = recommend(scoreAnswers([]));
    expect(sum(shares)).toBe(100);
    for (const org of Object.keys(shares)) {
      expect(ORG_CAUSE[org as keyof typeof ORG_CAUSE]).toBe("health");
    }
  });

  it("only ever suggests organizations on the recommended list", () => {
    const shares = recommend(
      scoreAnswers(
        pick("lidelse", "framtid", "system", "eksperter", "dyr-like-mye", "klima-svaert"),
      ),
    );
    for (const org of Object.keys(shares)) expect(ORG_KEYS).toContain(org);
    expect(sum(shares)).toBe(100);
  });

  it("gives GiveDirectly a large share to a donor who values autonomy", () => {
    const shares = recommend(
      scoreAnswers(pick("verdighet", "kontanter", "selv", "dyr-ingen", "klima-ikke")),
    );
    const largest = Object.entries(shares).sort((a, b) => b[1] - a[1])[0][0];
    expect(largest).toBe("GD");
  });

  it("leans on Smart fordeling for a donor who trusts the experts", () => {
    const shares = recommend(scoreAnswers(pick("sikkerhet", "eksperter")));
    const largest = Object.entries(shares).sort((a, b) => b[1] - a[1])[0][0];
    expect(largest).toBe("AGF");
  });

  it("splits between cause areas for a donor who cares about animals and climate", () => {
    const shares = recommend(scoreAnswers(pick("liv", "lidelse", "dyr-en-del", "klima-viktig")));
    const causes = byCause(shares).map((c) => c.cause);
    expect(causes).toEqual(["health", "animals", "climate"]);
    // Global health still gets the most when the donor also chose to save lives
    const [health, animals, climate] = byCause(shares).map((c) => c.percent);
    expect(health).toBeGreaterThan(animals);
    expect(health).toBeGreaterThan(climate);
  });

  it("leaves out tiny shares, but never the only organization in a cause area", () => {
    const shares = recommend(scoreAnswers(pick("liv", "verdighet", "dyr-like-mye", "klima-litt")));
    expect(sum(shares)).toBe(100);
    for (const [org, share] of Object.entries(shares) as [keyof typeof ORG_CAUSE, number][]) {
      const alone = byCause(shares).find((c) => c.cause === ORG_CAUSE[org])?.orgs.length === 1;
      if (!alone) expect(share).toBeGreaterThanOrEqual(MIN_ORG_PERCENT);
    }
    // Climate was asked for, so it stays, small as it is
    expect(shares.CATF).toBeGreaterThan(0);
  });

  it("keeps the number of organizations down", () => {
    const shares = recommend(scoreAnswers(pick("liv", "verdighet", "helse", "selv")));
    expect(Object.keys(shares).length).toBeLessThanOrEqual(MAX_ORGS);
    const health = byCause(shares).find((c) => c.cause === "health");
    expect(health?.orgs.length).toBeLessThanOrEqual(MAX_HEALTH_ORGS);
  });

  it("respects a no to animals and climate, whatever the other answers", () => {
    const shares = recommend(
      scoreAnswers(pick("lidelse", "framtid", "system", "eksperter", "dyr-ingen", "klima-ikke")),
    );
    expect(byCause(shares).map((c) => c.cause)).toEqual(["health"]);
  });

  it("splits half and half for a donor who weighs animals like humans", () => {
    const shares = recommend(scoreAnswers(pick("dyr-like-mye", "klima-ikke")));
    expect(byCause(shares).map((c) => c.percent)).toEqual([50, 50]);
  });

  it("gives the heart cause a fixed part of global health", () => {
    const shares = recommend(scoreAnswers(pick("liv", "hjerte-modre", "dyr-ingen", "klima-ikke")));
    // Mothers and newborns has no points of its own, so it gets exactly its fixed part
    expect(shares.GDMB).toBe(HEART_SHARE * 100);
    expect(sum(shares)).toBe(100);
  });

  it("keeps both organizations of a heart cause with two", () => {
    const shares = recommend(scoreAnswers(pick("verdighet", "hjerte-malaria", "kontanter")));
    expect(shares.AMF).toBeGreaterThan(0);
    expect(shares.MC).toBeGreaterThan(0);
    // GiveDirectly still gets in on the donor's own answers
    expect(shares.GD).toBeGreaterThan(0);
  });

  it("gives an efficiency seeker the standard split: all of global health to GiveWell", () => {
    expect(
      recommend(scoreAnswers(pick("liv", "effektivitetsjeger", "dyr-ingen", "klima-ikke"))),
    ).toEqual({ AGF: 100 });
    const shares = recommend(
      scoreAnswers(pick("effektivitetsjeger", "dyr-like-mye", "klima-svaert")),
    );
    expect(Object.keys(shares).sort()).toEqual(["AGF", "CATF", "GFI", "THL"]);
    expect(shares.THL).toBe(shares.GFI);
  });

  it("ignores a heart cause chosen before the donor turned efficiency seeker", () => {
    const scores = scoreAnswers(pick("hjerte-malaria", "effektivitetsjeger"));
    expect(scores.heart).toEqual([]);
    expect(recommend(scores)).toEqual({ AGF: 100 });
  });
});

describe("rebalance", () => {
  it("spreads the change over the others in proportion and keeps the total at 100", () => {
    const next = rebalance({ AMF: 50, MC: 30, GD: 20 }, "AMF", 70);
    expect(next).toEqual({ AMF: 70, MC: 18, GD: 12 });
    expect(sum(next)).toBe(100);
  });

  it("keeps organizations at 0 % in the list", () => {
    const next = rebalance({ AMF: 50, MC: 50 }, "AMF", 100);
    expect(next).toEqual({ AMF: 100, MC: 0 });
  });

  it("shares what is left equally when the others are all at 0 %", () => {
    expect(rebalance({ AMF: 100, MC: 0, GD: 0 }, "AMF", 60)).toEqual({ AMF: 60, MC: 20, GD: 20 });
  });

  it("clamps the value to 0–100", () => {
    expect(rebalance({ AMF: 50, MC: 50 }, "AMF", 140)).toEqual({ AMF: 100, MC: 0 });
  });
});

describe("the widget's distribution", () => {
  const shares: OrgShares = { AMF: 40, MC: 20, THL: 15, GFI: 10, CATF: 15 };

  it("groups by cause area, with organization shares that add up to 100 within each", () => {
    const prefilled = toPrefilled(shares, FALLBACK_IDS);
    expect(prefilled).toEqual([
      {
        causeAreaId: 1,
        share: 60,
        organizations: [
          { organizationId: 6, share: 67 },
          { organizationId: 5, share: 33 },
        ],
      },
      {
        causeAreaId: 2,
        share: 25,
        organizations: [
          { organizationId: 13, share: 60 },
          { organizationId: 14, share: 40 },
        ],
      },
      { causeAreaId: 3, share: 15, organizations: [{ organizationId: 16, share: 100 }] },
    ]);
  });

  it("writes the link format the widget reads", () => {
    expect(toDistributionParam(toPrefilled(shares, FALLBACK_IDS))).toBe(
      "1:60:6-67:5-33,2:25:13-60:14-40,3:15:16-100",
    );
  });

  it("sends a cause area that matches the standard split without organizations (Smart fordeling)", () => {
    const standard = { 1: { 1: 100 }, 2: { 13: 50, 14: 50 }, 3: { 16: 100 } };
    const prefilled = toPrefilled({ AGF: 77, CATF: 23 }, FALLBACK_IDS, standard);
    expect(prefilled).toEqual([
      { causeAreaId: 1, share: 77, organizations: [] },
      { causeAreaId: 3, share: 23, organizations: [] },
    ]);
    expect(toDistributionParam(prefilled)).toBe("1:77,3:23");
    // Not the standard split: the organizations stay
    expect(toPrefilled({ AMF: 60, THL: 40 }, FALLBACK_IDS, standard)).toEqual([
      { causeAreaId: 1, share: 60, organizations: [{ organizationId: 6, share: 100 }] },
      { causeAreaId: 2, share: 40, organizations: [{ organizationId: 13, share: 100 }] },
    ]);
  });
});

describe("what the widget takes", () => {
  const causeAreas = [
    {
      id: 11,
      name: "Global helse",
      isActive: true,
      organizations: [
        ...["AMF", "MC", "HKI", "NI", "GD", "GD MB"].map((abbreviation, i) => ({
          id: 100 + i,
          abbreviation,
          isActive: true,
          standardShare: 0,
        })),
        { id: 106, abbreviation: "AGF", isActive: true, standardShare: 100 },
        { id: 107, abbreviation: "FEM", isActive: false, standardShare: 0 },
      ],
    },
    {
      id: 12,
      name: "Dyrevelferd",
      isActive: true,
      organizations: [
        { id: 200, abbreviation: "THL", isActive: true, standardShare: 50 },
        { id: 201, abbreviation: "GFI", isActive: false, standardShare: 50 },
      ],
    },
    {
      id: 13,
      name: "Klima",
      isActive: false,
      organizations: [{ id: 300, abbreviation: "catf", isActive: true, standardShare: 100 }],
    },
  ];

  it("finds the ids by abbreviation, and which organizations can be given to", () => {
    const { ids, available, standard } = readWidgetOptions(causeAreas);
    expect(ids.causes).toEqual({ health: 11, animals: 12, climate: 13 });
    expect(ids.orgs.GDMB).toBe(105);
    expect(ids.orgs.CATF).toBe(300);
    // GFI is inactive, and so is the climate cause area
    expect(available).toEqual(["AMF", "MC", "HKI", "NI", "GD", "GDMB", "AGF", "THL"]);
    // The standard split only counts active organizations
    expect(standard).toEqual({ 11: { 106: 100 }, 12: { 200: 50 }, 13: { 300: 100 } });
  });

  it("keeps the fallback id of an organization the API doesn't list, and leaves it out", () => {
    const { ids, available } = readWidgetOptions([
      { id: 1, name: "Global helse", organizations: [{ id: 6, abbreviation: "AMF" }] },
    ]);
    expect(available).toEqual(["AMF"]);
    expect(ids.orgs.CATF).toBe(FALLBACK_IDS.orgs.CATF);
  });

  it("only suggests organizations the widget takes", () => {
    const available = readWidgetOptions(causeAreas).available;
    const scores = scoreAnswers(pick("liv", "lidelse", "dyr-en-del", "klima-viktig"));
    const shares = recommend(scores, available);
    expect(Object.keys(shares).every((o) => available.includes(o as never))).toBe(true);
    // No climate organization to give to: its share goes to the other cause areas
    expect(shares.CATF).toBeUndefined();
    expect(sum(shares)).toBe(100);
  });

  it("drops a heart cause the widget doesn't take, and the efficiency seeker's fund falls back", () => {
    const withoutGdmb = ORG_KEYS.filter((o) => o !== "GDMB");
    const heart = recommend(scoreAnswers(pick("liv", "hjerte-modre")), withoutGdmb);
    expect(heart.GDMB).toBeUndefined();
    expect(sum(heart)).toBe(100);
    const withoutAgf = ORG_KEYS.filter((o) => o !== "AGF");
    const efficient = recommend(scoreAnswers(pick("liv", "effektivitetsjeger")), withoutAgf);
    expect(efficient.AGF).toBeUndefined();
    expect(sum(efficient)).toBe(100);
  });
});

describe("explaining the result", () => {
  it("lists the donor's most chosen values first", () => {
    const scores = scoreAnswers(pick("liv", "helse", "sikkerhet", "like-viktig"));
    expect(topValues(scores.values)[0]).toBe("lives");
  });

  it("explains the split by the answers behind the biggest shares", () => {
    const scores = scoreAnswers(pick("sikkerhet", "eksperter", "dyr-ingen", "klima-ikke"));
    const shares = recommend(scores);
    // Trusting the experts gave GiveWell its share, so that comes first
    expect(Object.entries(shares).sort((a, b) => b[1] - a[1])[0][0]).toBe("AGF");
    expect(explain(scores, shares)[0]).toBe("trust");
  });

  it("does not explain a split by a cause the donor said no to", () => {
    const scores = scoreAnswers(pick("framtid", "liv", "dyr-ingen", "klima-ikke"));
    expect(explain(scores, recommend(scores))).not.toContain("future");
  });

  it("rounds the impact estimate down", () => {
    // 6 000 kr a year, 40 % to nets at 57 kr: 42.1 nets
    expect(outputsFor(6000, 40, 57)).toBe(42);
    expect(outputsFor(6000, 40, 0)).toBe(0);
  });
});
