import { describe, expect, it } from "vitest";
import {
  getYearReportDemo,
  YEAR_REPORT_DEMO_CODES,
  yearReportDemosAllowed,
} from "../../../../util/yearReportDemos";
import { recipients } from "./content";
import {
  buildYearReport,
  displayCount,
  displayFigure,
  mainPart,
  partsWithSlides,
  wholePercentages,
} from "./buildYearReport";
import { rowScale, rowsFor } from "./monthSquares";

const report = (code: string) => {
  const { donor } = getYearReportDemo(code)!;
  return buildYearReport(donor.donations, donor.year, donor.locale);
};
const entry = { recipient: "X", organization: "X", unit: null, count: null };

describe("buildYearReport", () => {
  it.each(YEAR_REPORT_DEMO_CODES)("accounts for every krone (%s)", (code) => {
    const r = report(code);
    const parts = r.parts.reduce((sum, p) => sum + p.amount, 0);
    expect(parts + r.pending).toBeCloseTo(r.total, 5);
    expect(r.months.reduce((a, b) => a + b, 0)).toBeCloseTo(r.total, 5);
  });

  it("shows Smart fordeling as a fund without a figure", () => {
    const r = report("smart-fordeling");
    expect(r.parts.map((p) => p.kind)).toEqual(["fund"]);
    expect(r.causeAreas.map((a) => a.key)).toEqual(["health"]);
    expect(r).toMatchObject({ total: 6800, donations: 13, pending: 0 });
  });

  it("shows the fund once for gifts through Smart fordeling and straight to it", () => {
    const agf = "GiveWell All Grants Fund";
    const impact = [
      { ...entry, recipient: "Smart fordeling", organization: agf, amount: 60 },
      { ...entry, recipient: agf, organization: agf, amount: 40 },
    ];
    const r = buildYearReport(
      [{ sum: "100", timestamp: "2026-03-01T12:00:00Z", impact }],
      2026,
      "no",
    );
    expect(r.parts).toHaveLength(1);
    expect(r.parts[0]).toMatchObject({ kind: "fund", amount: 100 });
  });

  it("counts a child with vitamin A for a year as one output, as GiveWell does", () => {
    const part = report("blandet").parts.find((p) => p.recipient.startsWith("Helen Keller"))!;
    expect(displayFigure(part)).toEqual({ type: "units", value: Math.floor(part.count!) });
  });

  it("has every Norwegian recipient with a figure in the overview demo", () => {
    const names = report("alle-effekttall").parts.map((p) => p.recipient.toLowerCase());
    for (const r of recipients.filter((r) => r.figure))
      expect(r.names.some((name) => names.includes(name))).toBe(true);
  });

  it("has the standard slides for each intervention with a gift card story, in both languages", () => {
    const names = ["Against Malaria", "Malaria Consortium", "Helen Keller", "New Incentives"];
    for (const name of names) {
      const { story, figure } = recipients.find((r) => r.names[0].startsWith(name.toLowerCase()))!;
      expect(figure).toBeDefined();
      for (const locale of ["no", "dk"] as const) {
        const { why, how, proof } = story![locale];
        expect(why?.stat ?? why?.chart).toBeTruthy();
        expect(how?.image).toBeTruthy();
        expect(proof?.waffle ?? proof?.chart).toBeTruthy();
      }
    }
  });

  it("tells why, how and what it leads to for interventions without a figure", () => {
    for (const name of ["family empowerment media", "the humane league", "good food institute"]) {
      const { story, figure } = recipients.find((r) => r.names.includes(name))!;
      expect(figure).toBeUndefined();
      for (const locale of ["no", "dk"] as const) {
        expect(story![locale].why?.stat).toBeTruthy();
        expect(story![locale].how?.image).toBeTruthy();
        expect(story![locale].proof?.stat).toBeTruthy();
      }
    }
    expect(mainPart(report("dansk-dyr"))?.recipient).toBe("The Humane League");
  });

  it("shows most of what the donor gave most to, of what has slides to show", () => {
    expect(mainPart(report("blandet"))?.kind).toBe("fund");
    expect(mainPart(report("effekttall"))?.recipient).toBe("Against Malaria Foundation");
    expect(mainPart(report("dansk"))?.recipient).toBe("Against Malaria Foundation");
  });

  it("keeps Danish animal welfare, planned and undistributed money", () => {
    const r = report("dansk");
    expect(r.causeAreas.map((a) => a.key)).toEqual(["health", "animals"]);
    expect(r.pending).toBe(500);
    expect(r.parts.filter((p) => p.kind === "operations")).toHaveLength(1);
    const league = r.parts.find((p) => p.recipient === "The Humane League");
    expect(league).toMatchObject({ kind: "described", causeArea: "animals", count: null });
    // Planned and sent money to one recipient is one part
    expect(league?.amount).toBeCloseTo(1800);
    expect(league?.expectedAmount).toBeCloseTo(300);
  });

  it("counts undistributed money in the cause area it was given to, when that is known", () => {
    const r = report("dansk");
    expect(r.causeAreas.map((a) => [a.key, Math.round(a.amount), a.pending])).toEqual([
      ["health", 3600, 0],
      ["animals", 3380, 500],
    ]);
    const unknown = buildYearReport(
      [{ sum: "500", timestamp: "2026-12-22T11:00:00Z", impact: [] }],
      2026,
      "dk",
    );
    expect(unknown).toMatchObject({ pending: 500, causeAreas: [] });
  });

  it("gives the three largest their own slides, with a figure or without, and Smart fordeling", () => {
    const names = (code: string, severalAreas: boolean) =>
      partsWithSlides(report(code), severalAreas).map((p) => p.recipient);
    expect(names("mye-forskjellig", false)).toEqual([
      "GiveWell All Grants Fund",
      "Against Malaria Foundation",
      "Malaria Consortium",
      "Helen Keller International",
    ]);
    expect(names("dansk-mye-forskjellig", true)).toEqual([
      "Against Malaria Foundation",
      "The Humane League",
      "Malaria Consortium",
    ]);
  });

  const gifts = (...impact: { recipient: string; amount: number; count?: number }[]) =>
    buildYearReport(
      [
        {
          sum: String(impact.reduce((sum, i) => sum + i.amount, 0)),
          timestamp: "2026-03-01T12:00:00Z",
          impact: impact.map((i) => ({
            ...entry,
            organization: i.recipient,
            unit: i.count ? "unit" : null,
            count: null,
            ...i,
          })),
        },
      ],
      2026,
      "dk",
    );

  it("gives every cause area a recipient with its own slides", () => {
    const r = gifts(
      { recipient: "Against Malaria Foundation", amount: 500, count: 8 },
      { recipient: "Malaria Consortium", amount: 400, count: 5 },
      { recipient: "Helen Keller International", amount: 300, count: 12 },
      { recipient: "Good Food Institute", amount: 50 },
      { recipient: "The Humane League", amount: 100 },
    );
    const own = (severalAreas: boolean) =>
      partsWithSlides(r, severalAreas).map((p) => p.recipient.split(" ")[0]);
    expect(own(true)).toEqual(["Against", "Malaria", "Helen", "The"]);
    expect(own(false)).toEqual(["Against", "Malaria", "Helen"]);
  });

  it("picks the same recipient among equal amounts, whatever order they come in", () => {
    const equal = [
      { recipient: "GiveDirectly", amount: 200, count: 17 },
      { recipient: "New Incentives", amount: 200, count: 0.15 },
      { recipient: "Malaria Consortium", amount: 200, count: 2.5 },
      { recipient: "Against Malaria Foundation", amount: 200.2, count: 3 },
    ];
    const order = [
      "Against Malaria Foundation",
      "Malaria Consortium",
      "GiveDirectly",
      "New Incentives",
    ];
    expect(gifts(...equal).parts.map((p) => p.recipient)).toEqual(order);
    expect(gifts(...equal.reverse()).parts.map((p) => p.recipient)).toEqual(order);
  });

  it("joins gifts with and without a figure to one recipient, under any of its names", () => {
    const r = gifts(
      { recipient: "Helen Keller Intl", amount: 300 },
      { recipient: "Malaria Consortium", amount: 400, count: 5 },
      { recipient: "Helen Keller International", amount: 200, count: 8 },
    );
    expect(r.parts).toHaveLength(2);
    expect(r.parts[0]).toMatchObject({
      kind: "figure",
      amount: 500,
      count: 8,
      amountWithoutFigure: 300,
    });
    expect(mainPart(r)).toBe(r.parts[0]);
  });

  it("never drops a recipient it has no texts for", () => {
    const r = buildYearReport(
      [{ sum: "100", timestamp: "2026-03-01T12:00:00Z", impact: [{ ...entry, amount: 100 }] }],
      2026,
      "dk",
    );
    expect(r.parts[0]).toMatchObject({ kind: "described", recipient: "X", causeArea: null });
    expect(r.causeAreas).toEqual([{ key: null, amount: 100, pending: 0 }]);
  });

  it("uses the local calendar year, also around New Year", () => {
    const at = (timestamp: string) => ({ sum: 100, timestamp, impact: [] });
    const r = buildYearReport(
      [at("2025-12-31T23:30:00Z"), at("2026-12-31T22:30:00Z"), at("2026-12-31T23:30:00Z")],
      2026,
      "no",
    );
    expect(r.donations).toBe(2);
    expect(r.months[0]).toBe(100);
    expect(r.months[11]).toBe(100);
  });
});

describe("numbers", () => {
  it("rounds units down and shows less than one as a share", () => {
    expect(displayCount(63.9)).toEqual({ type: "units", value: 63 });
    expect(displayCount(2.9999999999)).toEqual({ type: "units", value: 3 });
    expect(displayCount(0.15)).toEqual({ type: "share", percent: 15 });
    expect(displayCount(0.001)).toEqual({ type: "share", percent: 1 });
  });

  it("makes percentages that add up to 100", () => {
    expect(wholePercentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(wholePercentages([0, 0])).toEqual([0, 0]);
  });
});

it("serves the demos on previews and locally, never in production", () => {
  expect(yearReportDemosAllowed("preview", "production")).toBe(true);
  expect(yearReportDemosAllowed(undefined, "development")).toBe(true);
  expect(yearReportDemosAllowed("production", "production")).toBe(false);
  expect(yearReportDemosAllowed(undefined, "production")).toBe(false);
});

describe("rowScale", () => {
  it("takes the smallest round amount that fits and suits every month", () => {
    expect(rowScale([400, 2400], 20)).toEqual({ perRow: 200, exact: true });
    expect(rowScale([1500, 1700, 0], 20)).toEqual({ perRow: 100, exact: true });
    expect(rowScale([30], 100)).toEqual({ perRow: 1, exact: true });
    expect(rowScale([250_000], 100)).toEqual({ perRow: 2500, exact: true });
  });

  it("rounds to whole rows when no round amount suits", () => {
    const { perRow, exact } = rowScale([333, 1234], 20);
    expect({ perRow, exact }).toEqual({ perRow: 100, exact: false });
    expect([333, 1234, 10, 0].map((sum) => rowsFor(sum, perRow))).toEqual([3, 12, 1, 0]);
  });

  it("copes with a year without gifts", () => {
    expect(rowScale([0, 0], 20).perRow).toBe(1);
  });
});
