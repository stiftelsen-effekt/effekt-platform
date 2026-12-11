import { expect, test, type Page } from "@playwright/test";
import { stubAnalysisApi } from "../analysis-fixtures";

/**
 * Moving a donation to another donor: a Vipps payment without a KID was registered on the
 * anonymous donor, and belongs to a donor we know. Picking that donor clears the old donor's tax
 * unit, offers the new donor's, and sends the donation's distribution with the new donor, so the
 * API moves just this donation to a KID of theirs. Synthetic donors, numbers and amounts.
 */
const causeAreas = [
  {
    id: 1,
    name: "Global health",
    standardPercentageShare: 100,
    shortDescription: null,
    longDescription: null,
    informationUrl: null,
    isActive: true,
    ordering: 1,
    organizations: [
      {
        id: 1,
        causeAreaId: 1,
        name: "Against Malaria Foundation",
        standardShare: 100,
        isActive: true,
        ordering: 1,
      },
    ],
  },
];

const split = {
  kid: "87397824",
  donorId: 1464,
  taxUnitId: null,
  causeAreas: [
    {
      id: 1,
      name: "Global health",
      percentageShare: "100.000000000000000",
      standardSplit: true,
      organizations: [
        { id: 1, name: "Against Malaria Foundation", percentageShare: "100.000000000000000" },
      ],
    },
  ],
};

const donation = {
  id: 30001,
  donor: "Anonym Giver",
  donorId: 1464,
  email: "anon@example.org",
  sum: "200.00",
  transactionCost: "3.00",
  timestamp: "2026-11-27T00:00:00.000Z",
  paymentId: 4,
  paymentExternalRef: "36000000001",
  paymentMethod: "Vipps KID",
  KID: split.kid,
  metaOwnerId: 3,
  fundraiserId: null as string | null,
  distribution: split,
};

const kari = { id: 800, name: "Kari Eksempel", email: "kari@example.org" };

const taxUnits: Record<number, unknown[]> = {
  1464: [],
  800: [
    {
      id: 81,
      donorId: 800,
      name: "Kari Eksempel",
      ssn: "01019012345",
      archived: null,
      registered: "2024-01-01T00:00:00.000Z",
      numDonations: 3,
      sumDonations: "15000.00",
    },
  ],
};

async function openEdit(page: Page, d: typeof donation, updates: unknown[]) {
  await stubAnalysisApi(page, {
    extra: {
      "donations.get": d,
      "config.causeAreas.listActive": causeAreas,
      "config.causeAreas.listAll": causeAreas,
      "config.paymentMethods.list": [{ id: 4, name: "Vipps KID", abbriviation: "Vipps KID" }],
      "meta.owners": [{ id: 3, name: "EAN + Effekt", default: true }],
    },
    overrides: {
      "donors.get": (input) =>
        (input as { donorId: number }).donorId === kari.id
          ? kari
          : { id: 1464, name: "Anonym Giver", email: "anon@example.org" },
      "donors.search": () => ({ rows: [kari], pages: 1 }),
      "donors.taxUnits.list": (input) => taxUnits[(input as { donorId: number }).donorId] ?? [],
      "donations.update": (input) => {
        updates.push(input);
        return null;
      },
    },
  });
  await page.goto("/login");
  await page.getByRole("button", { name: /dev token/i }).click();
  await page.waitForURL("/");
  await page.goto(`/donations/${d.id}/edit`);
}

test("a donation on the anonymous donor moves to the donor it belongs to", async ({ page }) => {
  const updates: unknown[] = [];
  await openEdit(page, donation, updates);

  const donor = page.getByRole("combobox", { name: "Donor", exact: true });
  await expect(donor).toContainText("Anonym Giver");
  await donor.click();
  await page.getByRole("combobox", { name: "Search donors" }).fill("kari");
  await page.getByRole("option", { name: /Kari Eksempel/ }).click();
  await expect(donor).toContainText("Kari Eksempel");

  // The new donor's tax units are offered
  const taxUnit = page.getByRole("combobox", { name: "Tax unit" });
  await expect(taxUnit).toHaveText("No tax unit");
  await taxUnit.click();
  await page.getByRole("option", { name: "Kari Eksempel · 010190 •••••" }).click();

  await page.getByRole("button", { name: "Save changes" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("Donor: Anonym Giver → Kari Eksempel");
  await expect(confirm).toContainText("Tax unit: No tax unit → Kari Eksempel · 010190 •••••");
  await expect(confirm).not.toContainText("Distribution:");
  await confirm.getByRole("button", { name: "Save changes" }).click();

  await expect.poll(() => updates.length).toBe(1);
  expect(updates[0]).toEqual({
    id: donation.id,
    distribution: {
      donorId: 800,
      taxUnitId: 81,
      causeAreas: [
        {
          id: 1,
          percentageShare: "100",
          standardSplit: true,
          organizations: [{ id: 1, percentageShare: "100" }],
        },
      ],
    },
  });
});

test("a fundraiser donation can't be moved to another donor", async ({ page }) => {
  await openEdit(page, { ...donation, fundraiserId: "4" }, []);

  await expect(page.getByRole("combobox", { name: "Donor", exact: true })).toBeDisabled();
  await expect(page.getByText("Part of a fundraiser: remove it from the fundraiser")).toBeVisible();
});
