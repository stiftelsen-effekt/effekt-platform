import { createHash } from "crypto";
import { describe, expect, it } from "vitest";
import { hostKeyMatches, SFTP_ALGORITHMS } from "../custom_modules/sftp";

describe("giro SFTP connection settings", () => {
  const key = Buffer.from("fake host key blob");
  const fp = createHash("sha256").update(key).digest("base64").replace(/=+$/, "");

  it("accepts the pinned host key, with or without the SHA256: prefix", () => {
    expect(hostKeyMatches(key, fp)).toBe(true);
    expect(hostKeyMatches(key, `SHA256:${fp}`)).toBe(true);
  });

  it("rejects any other host key", () => {
    expect(hostKeyMatches(Buffer.from("someone else"), fp)).toBe(false);
  });

  it("offers no elliptic-curve key exchange", () => {
    expect(SFTP_ALGORITHMS.kex.some((k) => /curve25519|ecdh|nistp/.test(k))).toBe(false);
  });
});
