import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { callApi, resetToken } from "./api";

const JOB = "https://data.gieffektivt.no/scheduled/ocr/";
let tokens;
let jobStatuses;
let jobCalls;

beforeEach(() => {
  resetToken();
  vi.useFakeTimers();
  tokens = 0;
  jobStatuses = [];
  jobCalls = [];
  vi.stubGlobal("fetch", async (url, init) => {
    if (url.endsWith("/oauth/token")) {
      tokens++;
      return Response.json({ access_token: `token-${tokens}`, expires_in: 7200 });
    }
    jobCalls.push([url, init.method, init.headers.authorization]);
    return new Response(null, { status: jobStatuses.shift() ?? 200 });
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("reuses the token between calls", async () => {
  await callApi(JOB, { method: "POST" });
  vi.advanceTimersByTime(110 * 60 * 1000);
  await callApi(JOB, { method: "POST" });
  expect(tokens).toBe(1);
  expect(jobCalls).toEqual([
    [JOB, "POST", "Bearer token-1"],
    [JOB, "POST", "Bearer token-1"],
  ]);
});

test("gets a new token shortly before the old one expires", async () => {
  await callApi(JOB, { method: "POST" });
  vi.advanceTimersByTime(116 * 60 * 1000);
  await callApi(JOB, { method: "POST" });
  expect(tokens).toBe(2);
});

test("a rejected token is replaced and the call tried once more", async () => {
  jobStatuses = [401, 200];
  expect((await callApi(JOB, { method: "POST" })).status).toBe(200);
  expect(jobCalls.map((call) => call[2])).toEqual(["Bearer token-1", "Bearer token-2"]);
});

test("gives up after a second 401, and never repeats other failures", async () => {
  jobStatuses = [401, 401];
  expect((await callApi(JOB, { method: "POST" })).status).toBe(401);
  expect(jobCalls).toHaveLength(2);

  jobStatuses = [500];
  expect((await callApi(JOB, { method: "POST" })).status).toBe(500);
  expect(jobCalls).toHaveLength(3);
});

test("a failed token request is not cached", async () => {
  const working = fetch;
  vi.stubGlobal("fetch", async () => new Response(null, { status: 429 }));
  await expect(callApi(JOB, { method: "POST" })).rejects.toThrow("429");
  vi.stubGlobal("fetch", working);
  expect((await callApi(JOB, { method: "POST" })).status).toBe(200);
});
