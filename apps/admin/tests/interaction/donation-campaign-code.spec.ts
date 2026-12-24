import { expect, test } from "@playwright/test";
import { stubAnalysisApi } from "../analysis-fixtures";

/**
 * Editing a donation's campaign code: only the code is sent, so the API changes it for this
 * donation and leaves its distribution alone. Synthetic donor, numbers and amounts.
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
  kid: "000700000000001",
  donorId: 700,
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
  id: 20001,
  donor: "Ola Eksempel",
  donorId: 700,
  email: "ola@example.org",
  sum: "336000.00",
  transactionCost: "0.00",
  timestamp: "2026-10-15T10:00:00.000Z",
  paymentId: 2,
  paymentExternalRef: "bank-1",
  paymentMethod: "Bank",
  KID: split.kid,
  metaOwnerId: 3,
  fundraiserId: null,
  campaignCode: "AUTUMN",
  distribution: split,
};

test("a donation's campaign code is shown, changed and removed", async ({ page }) => {
  const updates: unknown[] = [];
  await stubAnalysisApi(page, {
    extra: {
      "donations.get": donation,
      "config.causeAreas.listActive": causeAreas,
      "config.causeAreas.listAll": causeAreas,
      "config.paymentMethods.list": [{ id: 2, name: "Bank", abbriviation: "Bank" }],
      "meta.owners": [{ id: 3, name: "EAN + Effekt", default: true }],
      "donors.taxUnits.list": [],
    },
    overrides: {
      "donations.update": (input) => {
        updates.push(input);
        return null;
      },
    },
  });
  await page.goto("/login");
  await page.getByRole("button", { name: /dev token/i }).click();
  await page.waitForURL("/");

  for (const [value, shown, sent] of [
    ["SPRING", "SPRING", "SPRING"],
    ["", "none", null],
  ] as const) {
    updates.length = 0;
    await page.goto(`/donations/${donation.id}/edit`);
    const code = page.getByRole("textbox", { name: "Campaign code" });
    await expect(code).toHaveValue("AUTUMN");
    await code.fill(value);
    await page.getByRole("button", { name: "Save changes" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText(`Campaign code: AUTUMN → ${shown}`);
    await confirm.getByRole("button", { name: "Save changes" }).click();
    await expect.poll(() => updates).toEqual([{ id: donation.id, campaignCode: sent }]);
  }
});
