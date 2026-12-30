import type { DonationImpactEntry } from "../models";
import type { YearReportDonor } from "../components/main/blocks/YearReport/YearReport";
import type { ReportDonation } from "../components/main/blocks/YearReport/buildYearReport";

/**
 * Made-up donors for showing the year report (/aaret-ditt) on Vercel previews and locally. The
 * donations have the shape Min Side loads (minside.donations), as each backend sends it. Production
 * never serves them.
 */

/** Kroner per output, about what the impact figures were in December 2026 */
const COST_NOK = { AMF: 59.8, MC: 77.9, HKI: 24.7, NI: 1335.4, GD: 11.8 };
/** Made up, near the Norwegian ones: the Danish backend has its own cost per transfer */
const COST_DKK = { AMF: 39, HKI: 16 };

type Share = Omit<DonationImpactEntry, "amount" | "count"> & {
  share: number;
  cost?: number;
};

const donation = (sum: number, date: string, shares: Share[]): ReportDonation => ({
  sum: String(sum),
  timestamp: `${date}T11:00:00.000Z`,
  impact: shares.map(({ share, cost, ...entry }) => ({
    ...entry,
    amount: sum * share,
    count: cost ? (sum * share) / cost : null,
  })),
});

const monthly = (sum: number, months: number[], shares: Share[]) =>
  months.map((m) => donation(sum, `2026-${String(m).padStart(2, "0")}-05`, shares));

const YEAR = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const no = (organization: string, unit: string | null, share: number, cost?: number): Share => ({
  recipient: organization,
  organization,
  unit,
  share,
  cost,
});

const AGF = "GiveWell All Grants Fund";

export type YearReportDemo = { description: string; donor: YearReportDonor };

const DEMOS: Record<string, YearReportDemo> = {
  "smart-fordeling": {
    description: "Bare Smart fordeling, uten effekttall. Det gjelder tre av fire givere.",
    donor: {
      name: "Kari",
      locale: "no",
      year: 2026,
      hasRecurringAgreement: true,
      donations: [
        ...monthly(400, YEAR, [no(AGF, null, 1)]),
        donation(2000, "2026-12-20", [no(AGF, null, 1)]),
      ],
    },
  },
  "en-donasjon": {
    description: "Bare én donasjon i løpet av året, til Smart fordeling. Har ikke fast avtale.",
    donor: {
      name: "Amir",
      locale: "no",
      year: 2026,
      hasRecurringAgreement: false,
      donations: [donation(500, "2026-10-14", [no(AGF, null, 1)])],
    },
  },
  effekttall: {
    description:
      "Bare organisasjoner med effekttall, også en liten gave til vaksiner. Har ikke fast avtale.",
    donor: {
      name: "Jonas",
      locale: "no",
      year: 2026,
      hasRecurringAgreement: false,
      donations: [
        ...monthly(
          1500,
          [2, 5, 9, 12],
          [
            no("Against Malaria Foundation", "Myggnett", 0.6, COST_NOK.AMF),
            no("Malaria Consortium", "Malariabehandlinger", 0.4, COST_NOK.MC),
          ],
        ),
        donation(200, "2026-05-17", [no("New Incentives", "Vaksinasjoner", 1, COST_NOK.NI)]),
        // No figure yet for this one: joined with the others to the same recipient
        donation(300, "2026-12-28", [no("Against Malaria Foundation", null, 1)]),
      ],
    },
  },
  "alle-effekttall": {
    description:
      "For gjennomlesing: alle norske tiltak med effekttall, med alle sidene for hvert tiltak.",
    donor: {
      name: "Alle tiltak med effekttall",
      locale: "no",
      year: 2026,
      hasRecurringAgreement: false,
      showEverything: true,
      donations: [
        donation(6000, "2026-02-10", [
          no("Against Malaria Foundation", "Myggnett", 1, COST_NOK.AMF),
        ]),
        donation(5000, "2026-04-10", [
          no("Malaria Consortium", "Malariabehandlinger", 1, COST_NOK.MC),
        ]),
        donation(4500, "2026-06-10", [no("New Incentives", "Vaksinasjoner", 1, COST_NOK.NI)]),
        donation(3000, "2026-09-10", [
          no("Helen Keller International", "A-vitamintilskudd", 1, COST_NOK.HKI),
        ]),
        donation(2000, "2026-11-10", [no("GiveDirectly", "Kontantoverføringer", 1, COST_NOK.GD)]),
      ],
    },
  },
  blandet: {
    description: "Smart fordeling, A-vitamin, en organisasjon uten effekttall og litt til drift.",
    donor: {
      name: "Ingrid",
      locale: "no",
      year: 2026,
      hasRecurringAgreement: true,
      donations: [
        ...monthly(1000, YEAR, [
          no(AGF, null, 0.6),
          no("Helen Keller International", "A-vitamintilskudd", 0.3, COST_NOK.HKI),
          no("Drift av Gi Effektivt", null, 0.1),
        ]),
        donation(3000, "2026-06-12", [no("Family Empowerment Media", null, 1)]),
      ],
    },
  },
  "mye-forskjellig": {
    description: "Norsk giver som har gitt til nesten alt: sju tiltak og drift.",
    donor: {
      name: "Solveig",
      locale: "no",
      year: 2026,
      hasRecurringAgreement: true,
      donations: monthly(1000, YEAR, [
        no(AGF, null, 0.3),
        no("Against Malaria Foundation", "Myggnett", 0.22, COST_NOK.AMF),
        no("Malaria Consortium", "Malariabehandlinger", 0.16, COST_NOK.MC),
        no("Helen Keller International", "A-vitamintilskudd", 0.12, COST_NOK.HKI),
        no("New Incentives", "Vaksinasjoner", 0.08, COST_NOK.NI),
        no("GiveDirectly", "Kontantoverføringer", 0.06, COST_NOK.GD),
        no("Family Empowerment Media", null, 0.04),
        no("Drift av Gi Effektivt", null, 0.02),
      ]),
    },
  },
  "dansk-mye-forskjellig": {
    description: "Dansk giver som har gitt til nesten alt, på tvers av saksområdene.",
    donor: {
      name: "Astrid",
      locale: "dk",
      year: 2026,
      hasRecurringAgreement: true,
      donations: monthly(1000, YEAR, [
        no("Against Malaria Foundation", "Antimalaria myggenet", 0.24, COST_DKK.AMF),
        no("Malaria Consortium", "Malariabehandlinger", 0.16, COST_NOK.MC),
        no("Helen Keller International", "A-vitamintilskud", 0.12, COST_DKK.HKI),
        no("New Incentives", "Vaccinationer", 0.08, COST_NOK.NI),
        no("GiveDirectly", "Kontantoverførsler", 0.06, COST_NOK.GD),
        no("The Humane League", null, 0.2),
        no("Good Food Institute", null, 0.1),
        no("Giv Effektivt", "kr. til vores arbejde og vækst", 0.04, 1),
      ]),
    },
  },
  dansk: {
    description:
      "Dansk giver med global sundhed, dyrevelfærd og drift. Noe er planlagt, og noe er ikke fordelt ennå.",
    donor: {
      name: "Freja",
      locale: "dk",
      year: 2026,
      hasRecurringAgreement: true,
      donations: [
        ...[...YEAR].map((m) => {
          // The last months' money is planned, not sent: "Forventet: <recipient>"
          const expected = m >= 11 ? "Forventet: " : "";
          return donation(600, `2026-${String(m).padStart(2, "0")}-01`, [
            {
              recipient: `${expected}Against Malaria Foundation`,
              organization: "Myggenet mod malaria",
              unit: "Antimalaria myggenet",
              share: 0.3,
              cost: COST_DKK.AMF,
            },
            {
              recipient: `${expected}Helen Keller International`,
              organization: "A-vitamin mod fejlernæring",
              unit: "A-vitamintilskud",
              share: 0.2,
              cost: COST_DKK.HKI,
            },
            {
              recipient: `${expected}The Humane League`,
              organization: "The Humane League",
              unit: null,
              share: 0.25,
            },
            {
              recipient: `${expected}Good Food Institute`,
              organization: "Good Food Institute",
              unit: null,
              share: 0.15,
            },
            {
              recipient: "Giv Effektivt",
              organization: "Giv Effektivts arbejde og vækst",
              unit: "kr. til vores arbejde og vækst",
              share: 0.1,
              cost: 1,
            },
          ]);
        }),
        // Not tied to a transfer yet: the Danish backend sends no impact entries. It doesn't send
        // the cause area either; that is made up, to show the money under it
        { sum: 500, timestamp: "2026-12-22T11:00:00.000Z", impact: [], causeArea: "animals" },
      ],
    },
  },
  "dansk-dyr": {
    description: "Dansk giver med bare dyrevelfærd og fødevareomstilling, uten effekttall.",
    donor: {
      name: "Mikkel",
      locale: "dk",
      year: 2026,
      hasRecurringAgreement: false,
      donations: monthly(
        300,
        [3, 4, 5, 6, 7, 8, 9, 10],
        [no("The Humane League", null, 0.7), no("Good Food Institute", null, 0.3)],
      ),
    },
  },
};

export const YEAR_REPORT_DEMO_CODES = Object.keys(DEMOS);

/** Allow-listed like the gift card demos (giftDemos.ts), so production never serves them */
export const yearReportDemosAllowed = (
  vercelEnv: string | undefined,
  nodeEnv: string | undefined,
) =>
  vercelEnv === "preview" ||
  vercelEnv === "development" ||
  (vercelEnv === undefined && nodeEnv !== "production");

export const getYearReportDemo = (code: string): YearReportDemo | null =>
  Object.hasOwn(DEMOS, code) ? DEMOS[code] : null;
