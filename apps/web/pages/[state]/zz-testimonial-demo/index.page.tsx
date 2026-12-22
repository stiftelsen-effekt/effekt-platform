// TEMPORARY preview page for the testimonial carousel. Remove before merging to main.
import { getAppStaticProps } from "../../_app.page";
import { SectionContainer } from "../../../components/main/layout/SectionContainer/sectionContainer";
import { TestimonialCarousel } from "../../../components/main/blocks/TestimonialCarousel/TestimonialCarousel";

const desc =
  "Sitattekst om hvordan Gi Effektivt har hjulpet vedkommende, som løfter fram bredde i både saksområder og strukturformer for filantropi. Sitattekst om hvordan Gi Effektivt har hjulpet vedkommende, som løfter fram bredde i både saksområder og strukturformer for filantropi.";

const cards = [
  {
    _key: "a",
    quote:
      "Vi fikk en samlet forståelse av våre verdier som familie, og en måte å bruke dem for å gjøre en forskjell i verden.",
    description: desc,
    name: "Familien Storfamilie Medlangtnavn",
    tags: ["Saksområde veiledning", "Oppstart av fond"],
    links: [{ _type: "link" as const, _key: "l", url: "https://example.org", newtab: true }],
  },
  {
    _key: "b",
    quote:
      "Endelig kunne vi gi med god samvittighet, og vite at pengene faktisk utgjør en forskjell.",
    description: desc,
    name: "Kari Nordmann",
    tags: ["Saksområde veiledning", "Oppstart av fond", "Testamentarisk gave"],
  },
  {
    _key: "c",
    quote: "Rådene var konkrete, ærlige og tilpasset oss.",
    description: "En kortere beskrivelse.",
    name: "Stiftelsen Eksempel",
    tags: ["Oppstart av fond"],
    links: [{ _type: "link" as const, _key: "l", url: "/" }],
  },
];

export default function Demo() {
  return (
    <>
      <SectionContainer heading="Hvit seksjon">
        <TestimonialCarousel testimonials={cards} locale="no" />
      </SectionContainer>
      <SectionContainer heading="Mørk seksjon" inverted>
        <TestimonialCarousel testimonials={cards} locale="no" />
      </SectionContainer>
      <SectionContainer heading="Ett sitat">
        <TestimonialCarousel testimonials={[cards[1]]} locale="no" />
      </SectionContainer>
    </>
  );
}

export const getStaticPaths = async () => ({ paths: [], fallback: "blocking" });

export const getStaticProps = async () => ({
  props: {
    appStaticProps: await getAppStaticProps({ draftMode: false, consentState: "undecided" }),
  },
});
