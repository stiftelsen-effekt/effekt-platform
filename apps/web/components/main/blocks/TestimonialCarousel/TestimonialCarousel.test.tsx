import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RouterContext, RouterContextValue } from "../../../../context/RouterContext";
import { MainLocale, MainLocaleContext } from "../../../../context/MainLocaleContext";
import { Testimonial } from "./TestimonialCard";
import { TestimonialCarousel } from "./TestimonialCarousel";

const routerContext = {
  articlesPagePath: ["artikler"],
  fundraisersPath: ["innsamlinger"],
} as unknown as RouterContextValue;

const render = (
  testimonials: Testimonial[],
  { locale = "no", ...props }: { read_more_label?: string; locale?: MainLocale } = {},
) =>
  renderToStaticMarkup(
    <MainLocaleContext.Provider value={locale}>
      <RouterContext.Provider value={routerContext}>
        <TestimonialCarousel testimonials={testimonials} {...props} />
      </RouterContext.Provider>
    </MainLocaleContext.Provider>,
  );

const card: Testimonial = {
  _key: "a",
  quote: "Vi fikk en samlet forståelse av våre verdier.",
  description: "En lengre tekst.",
  name: "Familien Storfamilie",
  tags: ["Saksområde veiledning", "Oppstart av fond"],
};

const links = (html: string) => html.match(/<a [^>]*>.*?<\/a>/g) ?? [];

describe("TestimonialCarousel", () => {
  it("shows the quote, description, name and tags", () => {
    const html = render([card]);
    expect(html).toContain("Vi fikk en samlet forståelse av våre verdier.");
    expect(html).toContain("En lengre tekst.");
    expect(html).toContain("Familien Storfamilie");
    expect(html).toContain("<li>Saksområde veiledning</li><li>Oppstart av fond</li>");
  });

  it("has no links, read more or arrow when the testimonial has no link", () => {
    const html = render([card]);
    expect(links(html)).toHaveLength(0);
    expect(html).not.toContain("Les mer");
    expect(html).not.toContain("→");
  });

  it("links read more and the name to the testimonial's link", () => {
    const html = render([
      { ...card, links: [{ _type: "link", _key: "l", url: "https://example.org", newtab: true }] },
    ]);
    const found = links(html);
    expect(found).toHaveLength(2);
    expect(found[0]).toContain("Les mer");
    expect(found[1]).toContain("Familien Storfamilie");
    for (const a of found) {
      expect(a).toContain('href="https://example.org"');
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
    }
  });

  it("links to pages on the site through navigation items", () => {
    const html = render([
      {
        ...card,
        links: [{ _type: "navitem", _key: "n", slug: "om-oss", pagetype: "generic_page" } as never],
      },
    ]);
    expect(html).toContain('href="/om-oss"');
  });

  it("drops navigation items without a page", () => {
    const html = render([
      {
        ...card,
        links: [{ _type: "navitem", _key: "n", slug: null, pagetype: "generic_page" } as never],
      },
    ]);
    expect(links(html)).toHaveLength(0);
    expect(html).not.toContain("Les mer");
  });

  it("drops links that aren't safe", () => {
    const html = render([
      { ...card, links: [{ _type: "link", _key: "l", url: "javascript:alert(1)" }] },
    ]);
    expect(links(html)).toHaveLength(0);
    expect(html).not.toContain("Les mer");
  });

  it("shows at most three tags", () => {
    const html = render([{ ...card, tags: ["En", "To", "Tre", "Fire"] }]);
    expect(html).toContain("<li>Tre</li>");
    expect(html).not.toContain("<li>Fire</li>");
  });

  it("uses the site's language for read more, or the editor's own text", () => {
    const linked = { ...card, links: [{ _type: "link" as const, _key: "l", url: "/" }] };
    expect(render([linked], { locale: "sv" })).toContain("Läs mer");
    expect(render([linked], { locale: "dk" })).toContain("Læs mere");
    expect(render([linked], { locale: "no", read_more_label: "Hele historien" })).toContain(
      "Hele historien",
    );
  });

  it("only shows arrows and dots with more than one testimonial", () => {
    expect(render([card])).not.toContain("<button");
    const html = render([card, { ...card, _key: "b" }, { ...card, _key: "c" }]);
    expect(html.match(/aria-label="Vis sitat/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Neste"');
  });

  it("gives a single quote its own outlined layout", () => {
    expect(render([card])).toContain('data-layout="single"');
    expect(render([card, { ...card, _key: "b" }])).toContain('data-layout="carousel"');
  });

  it("goes round for ever, starting with a quote on either side", () => {
    const html = render([
      { ...card, _key: "a", name: "Første" },
      { ...card, _key: "b", name: "Andre" },
    ]);
    // Three copies of the two cards, so there is always one on each side
    expect(html.match(/data-cy="testimonial-card"/g)).toHaveLength(6);
    // Only the card in the centre is announced: the first one, in the middle copy
    const cards = html.match(/<article [^>]*>/g) ?? [];
    expect(cards.map((c) => !c.includes("aria-hidden"))).toEqual([
      false,
      false,
      true,
      false,
      false,
      false,
    ]);
    expect(cards[2]).toContain('aria-label="1 av 2"');
    // The arrows are never switched off
    expect(html).not.toContain("disabled");
  });

  it("renders nothing without testimonials", () => {
    expect(render([])).toBe("");
  });
});
