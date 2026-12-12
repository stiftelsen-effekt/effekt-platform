import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Accordion } from "./Accordion";

describe("Accordion", () => {
  it("opens with a button that says what it controls", () => {
    const html = renderToStaticMarkup(<Accordion title="Read more" blocks={[]} />);

    const button = html.match(/<h2[^>]*><button([^>]*)>Read more/);
    expect(button).not.toBeNull();
    expect(button![1]).toContain('type="button"');
    expect(button![1]).toContain('aria-expanded="false"');

    const controls = button![1].match(/aria-controls="([^"]+)"/)![1];
    expect(html).toContain(`id="${controls}"`);
  });
});
