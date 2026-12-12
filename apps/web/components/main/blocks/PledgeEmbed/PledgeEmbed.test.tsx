import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PledgeEmbed } from "./PledgeEmbed";

describe("PledgeEmbed", () => {
  it("puts GWWC's pledge form element on the page", () => {
    const html = renderToStaticMarkup(
      <PledgeEmbed embedUrl="https://www.givingwhatwecan.org/pledge/flow/example_embed" />,
    );
    expect(html).toContain(
      '<gwwc-pledge-flow embed-url="https://www.givingwhatwecan.org/pledge/flow/example_embed">',
    );
  });

  it("shows nothing for a URL that isn't one of GWWC's embed pages", () => {
    for (const embedUrl of [
      undefined,
      "",
      "https://www.givingwhatwecan.org/pledge",
      "https://example.org/pledge/flow/example_embed",
    ]) {
      expect(renderToStaticMarkup(<PledgeEmbed embedUrl={embedUrl} />)).toBe("");
    }
  });
});
