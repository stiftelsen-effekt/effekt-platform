import { describe, it, beforeEach, afterEach, expect, vi } from "vitest";
import type { MockInstance } from "vitest";
import {
  isUserRegisteredInAuth0,
  repointAuth0DonorIdOnMerge,
  resetAuth0TokenCache,
} from "../custom_modules/auth0";

describe("auth0 Management API helpers", function () {
  let fetchStub: MockInstance;

  const loserId = 100;
  const winnerId = 200;
  const loserEmail = "loser@overlookhotel.com";

  function jsonResponse(status: number, body: unknown, statusText = "OK") {
    return {
      ok: status >= 200 && status < 300,
      status,
      statusText,
      json: async () => body,
      text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
    };
  }

  function stubAuth0Calls(options: {
    users?: unknown[];
    usersStatus?: number;
    /** Pages of the user search by donor id */
    searchPages?: unknown[][];
    searchStatus?: number;
    patchStatuses?: Record<string, number>;
  }) {
    fetchStub.mockImplementation(async (url: string, init?: RequestInit) => {
      const href = String(url);

      if (href.endsWith("/oauth/token")) {
        return jsonResponse(200, { access_token: "token", token_type: "Bearer", expires_in: 3600 });
      }

      if (href.includes("/users-by-email")) {
        return jsonResponse(options.usersStatus ?? 200, options.users ?? []);
      }

      if (href.includes("/api/v2/users?")) {
        const page = Number(new URL(href).searchParams.get("page"));
        return jsonResponse(options.searchStatus ?? 200, options.searchPages?.[page] ?? []);
      }

      const patchMatch = href.match(/\/api\/v2\/users\/(.+)$/);
      if (init?.method === "PATCH" && patchMatch) {
        const userId = decodeURIComponent(patchMatch[1]);
        const status = options.patchStatuses?.[userId] ?? 200;
        return jsonResponse(status, {}, status === 200 ? "OK" : "Error");
      }

      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${href}`);
    });
  }

  beforeEach(function () {
    process.env.AUTH0_CLIENT_ID = "test-client";
    process.env.AUTH0_CLIENT_SECRET = "test-secret";
    resetAuth0TokenCache();
    fetchStub = vi.spyOn(globalThis, "fetch").mockReturnValue(undefined as any);
    vi.spyOn(console, "error").mockReturnValue(undefined);
    vi.spyOn(console, "warn").mockReturnValue(undefined);
    vi.spyOn(console, "log").mockReturnValue(undefined);
  });

  afterEach(function () {
    vi.restoreAllMocks();
    resetAuth0TokenCache();
  });

  describe("isUserRegisteredInAuth0", function () {
    it("returns true when Auth0 has a user for the email", async function () {
      stubAuth0Calls({
        users: [{ user_id: "auth0|1", email: loserEmail, email_verified: true }],
      });

      expect(await isUserRegisteredInAuth0(loserEmail)).toBe(true);
    });

    it("returns false when the lookup fails", async function () {
      stubAuth0Calls({ usersStatus: 500 });

      expect(await isUserRegisteredInAuth0(loserEmail)).toBe(false);
    });
  });

  describe("repointAuth0DonorIdOnMerge", function () {
    const linkedUser = (userId: string, donorId?: unknown, email = "login@overlookhotel.com") => ({
      user_id: userId,
      email,
      email_verified: true,
      ...(donorId === undefined ? {} : { user_metadata: { "gieffektivt-user-id": donorId } }),
    });

    const patchCalls = () => fetchStub.mock.calls.filter((args) => args[1]?.method === "PATCH");

    it("does nothing when no login is linked to the loser", async function () {
      stubAuth0Calls({ searchPages: [[]] });

      expect(await repointAuth0DonorIdOnMerge(loserId, winnerId)).toStrictEqual([]);
      expect(patchCalls()).toHaveLength(0);
    });

    it("re-points a login whose email differs from the donor's", async function () {
      stubAuth0Calls({ users: [], searchPages: [[linkedUser("auth0|abc", loserId)]] });

      expect(await repointAuth0DonorIdOnMerge(loserId, winnerId)).toStrictEqual(["auth0|abc"]);

      const search = fetchStub.mock.calls.find((args) => String(args[0]).includes("/users?"));
      expect(new URL(String(search?.[0])).searchParams.get("q")).toBe(
        `user_metadata.gieffektivt-user-id:${loserId}`,
      );
      const [url, init] = patchCalls()[0];
      expect(String(url)).toBe("https://gieffektivt.eu.auth0.com/api/v2/users/auth0%7Cabc");
      expect(JSON.parse(String(init.body))).toStrictEqual({
        user_metadata: { "gieffektivt-user-id": winnerId },
      });
    });

    it("re-points every login linked to the loser, also with a string donor id", async function () {
      stubAuth0Calls({
        searchPages: [[linkedUser("auth0|one", loserId), linkedUser("auth0|two", String(loserId))]],
      });

      expect(await repointAuth0DonorIdOnMerge(loserId, winnerId)).toStrictEqual([
        "auth0|one",
        "auth0|two",
      ]);
    });

    it("reads every page of the search", async function () {
      const firstPage = Array.from({ length: 100 }, (_, i) => linkedUser(`auth0|${i}`, loserId));
      stubAuth0Calls({ searchPages: [firstPage, [linkedUser("auth0|last", loserId)]] });

      const updated = await repointAuth0DonorIdOnMerge(loserId, winnerId);

      expect(updated).toHaveLength(101);
      expect(updated.at(-1)).toBe("auth0|last");
    });

    it("leaves search results that are linked to another donor alone", async function () {
      stubAuth0Calls({
        searchPages: [[linkedUser("auth0|other", 999), linkedUser("auth0|no-metadata")]],
      });

      expect(await repointAuth0DonorIdOnMerge(loserId, winnerId)).toStrictEqual([]);
      expect(patchCalls()).toHaveLength(0);
    });

    it("throws when the search fails", async function () {
      stubAuth0Calls({ searchStatus: 503 });

      await expect(repointAuth0DonorIdOnMerge(loserId, winnerId)).rejects.toThrow(/503/);
    });

    it("throws when an update fails", async function () {
      stubAuth0Calls({
        searchPages: [[linkedUser("auth0|fail", loserId)]],
        patchStatuses: { "auth0|fail": 403 },
      });

      await expect(repointAuth0DonorIdOnMerge(loserId, winnerId)).rejects.toThrow(/403/);
    });

    it("does nothing without Management API credentials", async function () {
      process.env.AUTH0_CLIENT_ID = "";

      expect(await repointAuth0DonorIdOnMerge(loserId, winnerId)).toStrictEqual([]);
      expect(fetchStub).not.toHaveBeenCalled();
    });
  });
});
