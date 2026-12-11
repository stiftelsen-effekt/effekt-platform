import { describe, expect, it } from "vitest";
import { giftCertificateHref, isGiftCode } from "./giftcardPaths";

describe("gift card paths", () => {
  it("links a gift card's filled-in certificate", () => {
    expect(giftCertificateHref("kxbmtrwpzd")).toBe("/api/gavebevis/kxbmtrwpzd");
  });

  it("accepts only codes the API makes", () => {
    expect(isGiftCode("kxbmtrwpzd")).toBe(true);
    expect(isGiftCode("kxbmtrwpz")).toBe(false);
    expect(isGiftCode("Kxbmtrwpzd")).toBe(false);
    expect(isGiftCode("kxbmtrwpza")).toBe(false);
  });
});
