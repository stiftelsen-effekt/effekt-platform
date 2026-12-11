import { describe, expect, it } from "vitest";
import { getHref } from "./Links";

describe("getHref", () => {
  it("prefixes fundraiser pages with the fundraiser path", () => {
    const { href, isFundraiser } = getHref(
      { _type: "navitem", _key: "a", pagetype: "fundraiser_page", slug: "some-fundraiser" },
      ["articles"],
      ["innsamling"],
    );
    expect(href).toBe("/innsamling/some-fundraiser");
    expect(isFundraiser).toBe(true);
  });

  it("prefixes article pages with the articles path", () => {
    const { href } = getHref(
      { _type: "navitem", _key: "a", pagetype: "article_page", slug: "some-article" },
      ["articles"],
      ["innsamling"],
    );
    expect(href).toBe("/articles/some-article");
  });

  it("leaves generic pages unprefixed", () => {
    const { href, isFundraiser } = getHref(
      { _type: "navitem", _key: "a", pagetype: "generic_page", slug: "some-page" },
      ["articles"],
      ["innsamling"],
    );
    expect(href).toBe("/some-page");
    expect(isFundraiser).toBe(false);
  });
});
