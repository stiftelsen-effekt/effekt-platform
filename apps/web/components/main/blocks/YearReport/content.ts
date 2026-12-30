import type { Chapter } from "../GiftcardRecipient/GiftPage";

/**
 * Texts of the year report demo, Norwegian and Danish. DRAFT copy, in code only for the demo: in a
 * real report it belongs in Sanity, as the gift card stories do. The Norwegian facts and sources
 * are those of the published gift card stories; the All Grants Fund's are from
 * gieffektivt.no/smart-fordeling; the Danish animal facts are
 * from giveffektivt.dk (/dyrevelfaerd and /fodevareomstilling); family planning is from
 * gieffektivt.no/family-empowerment-media.
 */
export type ReportLocale = "no" | "dk";
export type CauseAreaKey = "health" | "animals";

type Text = Record<ReportLocale, string>;

/** The number on an intervention's first slide, read as one sentence from `lead` to `rest` */
type FigureText = {
  /** Over the number: "Du bidro til å beskytte" */
  lead: Text;
  /** Beside the number, one and several */
  one: Text;
  many: Text;
  /** Under the number: "mot malaria gjennom en hel sesong" */
  rest: Text;
  /** After a percentage, when the donor paid for less than one */
  shareOf: Text;
  /** No square per unit: for money, which is not a number of things or people */
  withoutSquares?: boolean;
};

/** What follows the number, the same three slides for every intervention */
export type InterventionStory = {
  /** Why it matters: the problem, with a big number or a chart */
  why?: Chapter;
  /** How it works, with a picture */
  how?: Chapter;
  /** What studies show it does */
  proof?: Chapter;
};

/** Why and how on one slide: the problem as heading and number, what is done about it as text */
export const shortStory = ({ why, how }: InterventionStory): Chapter | undefined =>
  why && how ? { ...why, _key: "short", text: how.text, image: how.image } : (why ?? how);

export type RecipientContent = {
  /** The names the two backends use, lower case */
  names: string[];
  causeArea: CauseAreaKey;
  title: Text;
  figure?: FigureText;
  /** What the recipient does, for recipients without a figure */
  about?: Text;
  story?: Record<ReportLocale, InterventionStory>;
};

/** A picture from the published gift card stories (in both Sanity datasets), with its hotspot */
const storyImage = (id: string, alt: string, x: number, y: number): Chapter["image"] => ({
  asset: { _ref: `image-${id}` },
  alt,
  hotspot: { x, y, width: 0.4, height: 0.4 },
});

const STORY_IMAGES = {
  net: "f630655f7167b46273c0b27c6d56c486dc97f386-1440x640-jpg",
  medicine: "e36afd94fc8309852d126fff77c00c55d713d1dc-3200x2133-jpg",
  vitaminA: "ff8199bb5a63bb82422edfca7d2dc00019061de2-2560x1707-jpg",
  // From gieffektivt.no/family-empowerment-media
  familyPlanning: "60243529c508eb342429e0d90d60e15945b52929-1207x691-png",
  vaccine: "fab7f1360cc530139b5211ce3b8ab5e5d476a5bd-2014x1406-jpg",
};

/** A picture from giveffektivt.dk: the Danish website has its own Sanity project */
const danishImage = (id: string, alt: string, x: number, y: number): Chapter["image"] => ({
  ...storyImage(id, alt, x, y)!,
  source: { projectId: "2k8sn9h2", dataset: "production" },
});
const DANISH_IMAGES = {
  animals: "05e87c1e34cff3014de7081a75a42dfa1294dd5a-1931x1087-avif",
  food: "d98718041105531b1509d17cc2f314aa4e965b4a-1920x1033-jpg",
};

/** Malaria cases by month in the Sahel, as in the gift card story; the season is highlighted */
const seasonBars = (months: string[]) =>
  [2, 1, 1, 1, 2, 4, 8, 14, 16, 12, 5, 3].map((value, i) => ({
    _key: String(i),
    label: months[i],
    value,
    highlight: i >= 6 && i <= 9,
  }));

export const recipients: RecipientContent[] = [
  {
    names: ["against malaria foundation"],
    causeArea: "health",
    title: { no: "Myggnett mot malaria", dk: "Myggenet mod malaria" },
    figure: {
      lead: { no: "Du bidro til å dele ut", dk: "Du bidrog til at uddele" },
      one: { no: "myggnett", dk: "myggenet" },
      many: { no: "myggnett", dk: "myggenet" },
      rest: {
        no: "som beskytter familier mot malaria i flere år",
        dk: "som beskytter familier mod malaria i flere år",
      },
      shareOf: {
        no: "av det det koster å dele ut ett myggnett",
        dk: "af det, det koster at uddele ét myggenet",
      },
    },
    story: {
      no: {
        why: {
          _key: "why",
          heading: "Malaria rammer barna hardest",
          text: "Myggen som sprer malaria, stikker om natten, mens familiene sover.",
          stat: { value: "Over 600 000", label: "døde av malaria i 2024" },
        },
        how: {
          _key: "how",
          heading: "Et nett over senga",
          text: "Et myggnett behandlet med insektmiddel henges over senga og holder myggen unna hele natten. Hvert nett beskytter én til to personer.",
          image: storyImage(
            STORY_IMAGES.net,
            "En mor henger opp et myggnett med barnet på ryggen",
            0.7,
            0.4,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Nesten en halvering av malariatilfeller",
          text: "Familier som sover under nett, får nesten halvparten så mange malariatilfeller.",
          waffle: {
            share: 45,
            empty_label: "Forhindret av nettet",
            filled_label: "Skjer likevel",
            caption: "Kilde: Cochrane-gjennomgang (Pryce m.fl., 2018)",
          },
        },
      },
      dk: {
        why: {
          _key: "why",
          heading: "Malaria rammer børnene hårdest",
          text: "Myggen, der spreder malaria, stikker om natten, mens familierne sover.",
          stat: { value: "Over 600 000", label: "døde af malaria i 2024" },
        },
        how: {
          _key: "how",
          heading: "Et net over sengen",
          text: "Et myggenet behandlet med insektmiddel hænges over sengen og holder myggene væk hele natten. Hvert net beskytter én til to personer.",
          image: storyImage(
            STORY_IMAGES.net,
            "En mor hænger et myggenet op med barnet på ryggen",
            0.7,
            0.4,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Næsten en halvering af malariatilfælde",
          text: "Familier, der sover under net, får næsten halvt så mange malariatilfælde.",
          waffle: {
            share: 45,
            empty_label: "Forhindret af nettet",
            filled_label: "Sker alligevel",
            caption: "Kilde: Cochrane-gennemgang (Pryce m.fl., 2018)",
          },
        },
      },
    },
  },
  {
    names: ["malaria consortium"],
    causeArea: "health",
    title: { no: "Malariamedisin", dk: "Medicin mod malaria" },
    figure: {
      lead: { no: "Du bidro til å beskytte", dk: "Du bidrog til at beskytte" },
      one: { no: "barn", dk: "barn" },
      many: { no: "barn", dk: "børn" },
      rest: { no: "mot malaria gjennom et helt år", dk: "mod malaria gennem et helt år" },
      shareOf: {
        no: "av det det koster å beskytte ett barn mot malaria gjennom et helt år",
        dk: "af det, det koster at beskytte ét barn mod malaria gennem et helt år",
      },
    },
    story: {
      no: {
        why: {
          _key: "why",
          heading: "Malaria rammer hardest i regntiden",
          text: "I Sahel-beltet i Afrika kommer de fleste tilfellene i løpet av noen få måneder. Det er da barna trenger beskyttelse mest.",
          chart: {
            title: "Malariatilfeller gjennom året i Sahel, Afrika",
            highlight_label: "Barna får medisin i månedene smitten er størst",
            bars: seasonBars([
              "Jan",
              "Feb",
              "Mar",
              "Apr",
              "Mai",
              "Jun",
              "Jul",
              "Aug",
              "Sep",
              "Okt",
              "Nov",
              "Des",
            ]),
          },
        },
        how: {
          _key: "how",
          heading: "Én runde i måneden, hele sesongen",
          text: "Barna får forebyggende malariamedisin én gang i måneden gjennom regntiden, fire eller fem runder i året. Malaria Consortium deler den ut sammen med helsemyndighetene, gjennom lokale helsearbeidere som kjenner familiene.",
          image: storyImage(
            STORY_IMAGES.medicine,
            "En mor gir babyen sin forebyggende malariamedisin",
            0.55,
            0.45,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Tre av fire malariatilfeller forhindres",
          text: "I kontrollerte studier hadde barna som fikk medisinen rundt tre fjerdedeler færre tilfeller i sesongen.",
          waffle: {
            share: 75,
            empty_label: "Forhindret av medisinen",
            filled_label: "Skjer likevel",
            caption: "Kilde: Cochrane-gjennomgang (Meremikwu m.fl.)",
          },
        },
      },
      dk: {
        why: {
          _key: "why",
          heading: "Malaria rammer hårdest i regntiden",
          text: "I Sahel-bæltet i Afrika kommer de fleste tilfælde i løbet af få måneder. Det er dér, børnene har mest brug for beskyttelse.",
          chart: {
            title: "Malariatilfælde gennem året i Sahel, Afrika",
            highlight_label: "Børnene får medicin i de måneder, hvor smitten er størst",
            bars: seasonBars([
              "Jan",
              "Feb",
              "Mar",
              "Apr",
              "Maj",
              "Jun",
              "Jul",
              "Aug",
              "Sep",
              "Okt",
              "Nov",
              "Dec",
            ]),
          },
        },
        how: {
          _key: "how",
          heading: "Én runde om måneden, hele sæsonen",
          text: "Børnene får forebyggende malariamedicin én gang om måneden gennem regntiden, fire eller fem runder om året. Malaria Consortium deler den ud sammen med sundhedsmyndighederne, gennem lokale sundhedsarbejdere, der kender familierne.",
          image: storyImage(
            STORY_IMAGES.medicine,
            "En mor giver sin baby forebyggende malariamedicin",
            0.55,
            0.45,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Tre ud af fire malariatilfælde forhindres",
          text: "I kontrollerede studier havde de børn, der fik medicinen, omkring tre fjerdedele færre tilfælde i sæsonen.",
          waffle: {
            share: 75,
            empty_label: "Forhindret af medicinen",
            filled_label: "Sker alligevel",
            caption: "Kilde: Cochrane-gennemgang (Meremikwu m.fl.)",
          },
        },
      },
    },
  },
  {
    names: ["helen keller international", "helen keller intl"],
    causeArea: "health",
    title: { no: "A-vitamintilskudd", dk: "A-vitamin mod fejlernæring" },
    figure: {
      lead: { no: "Du bidro til å gi", dk: "Du bidrog til at give" },
      one: { no: "barn", dk: "barn" },
      many: { no: "barn", dk: "børn" },
      rest: { no: "A-vitamin i et helt år", dk: "A-vitamin i et helt år" },
      shareOf: {
        no: "av det det koster å gi ett barn A-vitamin i et helt år",
        dk: "af det, det koster at give ét barn A-vitamin i et helt år",
      },
    },
    story: {
      no: {
        why: {
          _key: "why",
          heading: "Mangel på A-vitamin er farlig for små barn",
          text: "Uten nok A-vitamin svekkes immunforsvaret, og barna tåler vanlige sykdommer som diaré og meslinger dårligere. Mangelen kan også gi nattblindhet.",
          stat: { value: "Over 200 000", label: "barn dør av A-vitaminmangel hvert år" },
        },
        how: {
          _key: "how",
          heading: "To kapsler i året",
          text: "Barn mellom seks måneder og fem år får to høykonsentrerte doser med A-vitamin i året gjennom kampanjer eller helsetjenesten i samarbeid med Helen Keller International.",
          image: storyImage(STORY_IMAGES.vitaminA, "Et barn får en dose A-vitamin", 0.48, 0.42),
        },
        proof: {
          _key: "proof",
          heading: "Færre barn blir nattblinde",
          text: "Barn som får A-vitamin, får om lag to tredjedeler færre tilfeller av nattblindhet.",
          waffle: {
            share: 68,
            empty_label: "Forhindret av A-vitamin",
            filled_label: "Skjer likevel",
            caption: "Kilde: Cochrane-gjennomgang (Imdad m.fl., 2022)",
          },
        },
      },
      dk: {
        why: {
          _key: "why",
          heading: "Mangel på A-vitamin er farlig for små børn",
          text: "Uden nok A-vitamin svækkes immunforsvaret, og børnene tåler almindelige sygdomme som diarré og mæslinger dårligere. Manglen kan også give natteblindhed.",
          stat: { value: "Over 200 000", label: "børn dør af A-vitaminmangel hvert år" },
        },
        how: {
          _key: "how",
          heading: "To kapsler om året",
          text: "Børn mellem seks måneder og fem år får to højkoncentrerede doser A-vitamin om året gennem kampagner eller sundhedsvæsenet i samarbejde med Helen Keller International.",
          image: storyImage(STORY_IMAGES.vitaminA, "Et barn får en dosis A-vitamin", 0.48, 0.42),
        },
        proof: {
          _key: "proof",
          heading: "Færre børn bliver natteblinde",
          text: "Børn, der får A-vitamin, får omkring to tredjedele færre tilfælde af natteblindhed.",
          waffle: {
            share: 68,
            empty_label: "Forhindret af A-vitamin",
            filled_label: "Sker alligevel",
            caption: "Kilde: Cochrane-gennemgang (Imdad m.fl., 2022)",
          },
        },
      },
    },
  },
  {
    names: ["new incentives"],
    causeArea: "health",
    title: { no: "Vaksinasjoner", dk: "Vacciner til spædbørn" },
    figure: {
      lead: { no: "Du bidro til å hjelpe", dk: "Du bidrog til at hjælpe" },
      one: { no: "barn", dk: "barn" },
      many: { no: "barn", dk: "børn" },
      rest: {
        no: "å få alle vaksinene de trenger",
        dk: "med at få alle de vacciner, de har brug for",
      },
      shareOf: {
        no: "av det det koster å hjelpe ett barn å få alle vaksinene det trenger",
        dk: "af det, det koster at hjælpe ét barn med at få alle de vacciner, det har brug for",
      },
    },
    story: {
      no: {
        why: {
          _key: "why",
          heading: "Nigeria har flest uvaksinerte barn i verden",
          text: "For mange familier koster reisen til helsestasjonen tid og penger de ikke har. Derfor står barna uten beskyttelse mot sykdommer vi kan forebygge.",
          stat: { value: "2,1 millioner", label: "barn uten en eneste vaksine i 2024" },
        },
        how: {
          _key: "how",
          heading: "En liten pengesum for hvert besøk",
          text: "New Incentives gir familiene en liten pengesum når de kommer til helsestasjonen med barnet til de faste vaksinene – blant annet BCG-vaksinen mot tuberkulose og vaksinen mot meslinger.",
          image: storyImage(
            STORY_IMAGES.vaccine,
            "En mor med babyen sin på helsestasjonen",
            0.42,
            0.42,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Mer enn dobbelt så mange fullvaksinerte barn",
          text: "I en randomisert studie nord i Nigeria ble andelen fullvaksinerte spedbarn mer enn doblet der familiene fikk pengegaven.",
          chart: {
            title: "Andel fullvaksinerte spedbarn",
            horizontal: true,
            bars: [
              { _key: "a", label: "Uten pengegave", value: 25 },
              { _key: "b", label: "Med pengegave", value: 52, highlight: true },
            ],
            caption:
              "Kilde: randomisert studie i Katsina, Zamfara og Jigawa (IDinsight, 2017–2020)",
          },
        },
      },
      dk: {
        why: {
          _key: "why",
          heading: "Nigeria har flest uvaccinerede børn i verden",
          text: "For mange familier koster rejsen til sundhedsklinikken tid og penge, de ikke har. Derfor står børnene uden beskyttelse mod sygdomme, vi kan forebygge.",
          stat: { value: "2,1 millioner", label: "børn uden en eneste vaccine i 2024" },
        },
        how: {
          _key: "how",
          heading: "Et lille pengebeløb for hvert besøg",
          text: "New Incentives giver familierne et lille pengebeløb, når de kommer til sundhedsklinikken med barnet til de faste vacciner – blandt andet BCG-vaccinen mod tuberkulose og vaccinen mod mæslinger.",
          image: storyImage(
            STORY_IMAGES.vaccine,
            "En mor med sin baby på sundhedsklinikken",
            0.42,
            0.42,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Mere end dobbelt så mange fuldt vaccinerede børn",
          text: "I et randomiseret studie i det nordlige Nigeria blev andelen af fuldt vaccinerede spædbørn mere end fordoblet, hvor familierne fik pengegaven.",
          chart: {
            title: "Andel fuldt vaccinerede spædbørn",
            horizontal: true,
            bars: [
              { _key: "a", label: "Uden pengegave", value: 25 },
              { _key: "b", label: "Med pengegave", value: 52, highlight: true },
            ],
            caption:
              "Kilde: randomiseret studie i Katsina, Zamfara og Jigawa (IDinsight, 2017–2020)",
          },
        },
      },
    },
  },
  // No published story to draw on yet: only what the recipient page says
  {
    names: ["givedirectly", "give directly"],
    causeArea: "health",
    title: { no: "Kontantoverføringer", dk: "Kontantoverførsler" },
    figure: {
      lead: { no: "Du bidro til å gi", dk: "Du bidrog til at give" },
      one: { no: "dollar", dk: "dollar" },
      many: { no: "dollar", dk: "dollars" },
      rest: {
        no: "rett til familier i ekstrem fattigdom",
        dk: "direkte til familier i ekstrem fattigdom",
      },
      shareOf: { no: "av én dollar overført", dk: "af én dollar overført" },
      withoutSquares: true,
    },
    story: {
      no: {
        how: {
          _key: "how",
          heading: "Penger rett til familiene",
          text: "GiveDirectly overfører penger direkte til mennesker som lever i ekstrem fattigdom.",
          stat: { lead: "Over", value: "900 millioner", label: "dollar overført siden 2009" },
        },
      },
      dk: {
        how: {
          _key: "how",
          heading: "Penge direkte til familierne",
          text: "GiveDirectly overfører penge direkte til mennesker, der lever i ekstrem fattigdom.",
          stat: { lead: "Over", value: "900 millioner", label: "dollars overført siden 2009" },
        },
      },
    },
  },
  {
    names: ["family empowerment media"],
    causeArea: "health",
    title: { no: "Familieplanlegging", dk: "Familieplanlægning" },
    about: {
      no: "Family Empowerment Media lager radioprogrammer som gir familier i Nigeria kunnskap om prevensjon og familieplanlegging.",
      dk: "Family Empowerment Media laver radioprogrammer, der giver familier i Nigeria viden om prævention og familieplanlægning.",
    },
    story: {
      no: {
        why: {
          _key: "why",
          heading: "Utilsiktede graviditeter kan koste liv",
          text: "Én av fem av dødsfallene skjer i Nigeria. En viktig årsak til uønskede graviditeter er mangel på kunnskap om moderne prevensjon.",
          stat: {
            lead: "Nesten",
            value: "90 000",
            label: "kvinner dør hvert år av komplikasjoner fra utilsiktede graviditeter",
          },
        },
        how: {
          _key: "how",
          heading: "Kunnskap på radioen",
          text: "Family Empowerment Media lager radiokampanjer om prevensjon. Færre uønskede fødsler gjør også at jenter kan gå lenger på skolen.",
          image: storyImage(
            STORY_IMAGES.familyPlanning,
            "En smilende mor med barnet sitt på armen",
            0.55,
            0.3,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Flere bruker prevensjon",
          text: "En uavhengig evaluering av et pilotprogram i delstaten Kano i Nigeria i 2021 fant 250 000 nye brukere av prevensjon.\n\nOrganisasjonen er ganske ny, så det er større usikkerhet om hvor mye hver krone gir.",
          stat: { value: "75 %", label: "økning i bruk av prevensjon i området" },
        },
      },
      dk: {
        why: {
          _key: "why",
          heading: "Utilsigtede graviditeter kan koste liv",
          text: "Hvert femte af dødsfaldene sker i Nigeria. En vigtig årsag til uønskede graviditeter er mangel på viden om moderne prævention.",
          stat: {
            lead: "Næsten",
            value: "90 000",
            label: "kvinder dør hvert år af komplikationer fra utilsigtede graviditeter",
          },
        },
        how: {
          _key: "how",
          heading: "Viden i radioen",
          text: "Family Empowerment Media laver radiokampagner om prævention. Færre uønskede fødsler betyder også, at piger kan gå længere i skole.",
          image: storyImage(
            STORY_IMAGES.familyPlanning,
            "En smilende mor med sit barn på armen",
            0.55,
            0.3,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Flere bruger prævention",
          text: "En uafhængig evaluering af et pilotprogram i delstaten Kano i Nigeria i 2021 fandt 250.000 nye brugere af prævention.\n\nOrganisationen er ret ny, så der er større usikkerhed om, hvor meget hver krone giver.",
          stat: { value: "75 %", label: "stigning i brugen af prævention i området" },
        },
      },
    },
  },
  {
    names: ["the humane league"],
    causeArea: "animals",
    title: { no: "Dyrevelferd", dk: "Dyrevelfærd" },
    about: {
      no: "The Humane League får selskaper til å gi dyr i matproduksjonen bedre liv, for eksempel ved å slutte med egg fra burhøns.",
      dk: "The Humane League får virksomheder til at give dyr i fødevareproduktionen bedre liv, for eksempel ved at droppe æg fra burhøns.",
    },
    story: {
      no: {
        why: {
          _key: "why",
          heading: "Avlet til å vokse for fort",
          text: "Slaktekyllinger er avlet til å vokse så raskt at bein og organer ofte ikke klarer å følge med.",
          stat: {
            value: "Over 27 %",
            label:
              "av slaktekyllingene i en undersøkelse av 51 000 fugler hadde dårlig bevegelighet",
          },
        },
        how: {
          _key: "how",
          heading: "Avtaler som endrer hele bransjen",
          text: "The Humane League får store matselskaper til å forplikte seg til bedre dyrevelferd, for eksempel å slutte med egg fra burhøns eller gi kyllingene mer plass. Slik kan én avtale endre livet til svært mange dyr.",
          image: danishImage(
            DANISH_IMAGES.animals,
            "Smågriser som ligger tett sammen i en binge",
            0.7,
            0.6,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Løfter som blir fulgt opp",
          text: "The Humane League har bidratt til løftene siden 2005, og passer på at selskapene holder dem.\n\nAnimal Charity Evaluators regner organisasjonen blant de mest effektive i verden til å redusere dyrs lidelse.",
          stat: {
            value: "Over 2 700",
            label: "virksomheter har lovet å slutte med egg fra burhøns",
          },
        },
      },
      dk: {
        why: {
          _key: "why",
          heading: "Avlet til at vokse for hurtigt",
          text: "Slagtekyllinger er avlet til at vokse så hurtigt, at ben og organer ofte ikke kan følge med.",
          stat: {
            value: "Over 27 %",
            label:
              "af slagtekyllingerne i en undersøgelse af 51.000 fugle havde dårlig bevægelighed",
          },
        },
        how: {
          _key: "how",
          heading: "Aftaler, der ændrer hele branchen",
          text: "The Humane League får store fødevarevirksomheder til at forpligte sig til bedre dyrevelfærd, for eksempel at droppe æg fra burhøns eller give kyllingerne mere plads. Sådan kan én aftale ændre livet for rigtig mange dyr.",
          image: danishImage(
            DANISH_IMAGES.animals,
            "Smågrise, der ligger tæt sammen i en sti",
            0.7,
            0.6,
          ),
        },
        proof: {
          _key: "proof",
          heading: "Løfter, der bliver fulgt op",
          text: "The Humane League har medvirket til løfterne siden 2005 og arbejder for, at virksomhederne holder dem.\n\nAnimal Charity Evaluators vurderer organisationen som en af de mest effektive i verden til at reducere dyrs lidelse.",
          stat: { value: "Over 2 700", label: "virksomheder har lovet at droppe æg fra burhøns" },
        },
      },
    },
  },
  {
    names: ["good food institute", "the good food institute"],
    causeArea: "animals",
    // A soft hyphen, for the narrow bar labels on phones
    title: { no: "Matomstilling", dk: "Fødevare\u00adomstilling" },
    about: {
      no: "The Good Food Institute arbeider for at alternativer til kjøtt, egg og melk skal bli bedre og billigere, med åpen forskning og politisk arbeid.",
      dk: "The Good Food Institute arbejder for, at alternativer til kød, æg og mælk bliver bedre og billigere, med åben forskning og politisk arbejde.",
    },
    story: {
      no: {
        why: {
          _key: "why",
          heading: "Kjøtt krever mye jord",
          text: "Likevel gir kjøtt, meieriprodukter og oppdrettsfisk bare 17 % av kaloriene vi spiser. Utvidelsen av landbruket er en av de viktigste årsakene til tap av natur.",
          stat: {
            lead: "Rundt",
            value: "80 %",
            label: "av verdens landbruksjord brukes til husdyr og dyrefôr",
          },
        },
        how: {
          _key: "how",
          heading: "Bedre alternativer til kjøtt",
          text: "The Good Food Institute arbeider for at alternativer til kjøtt, egg og melk skal bli bedre og billigere. Det gjør de med åpen forskning, politisk arbeid og samarbeid med bedrifter.",
          image: danishImage(DANISH_IMAGES.food, "Et tre på en grønn åker i kveldslys", 0.53, 0.55),
        },
        proof: {
          _key: "proof",
          heading: "Støtte fra det offentlige",
          text: "I 2025 bidro The Good Food Institute til at Storbritannia prioriterte alternative proteiner, ifølge Giving Green.\n\nEffekten er mer usikker her enn på andre områder, og vanskeligere å regne på.",
          stat: {
            value: "15 millioner",
            label: "pund til et britisk innovasjonssenter for alternative proteiner",
          },
        },
      },
      dk: {
        why: {
          _key: "why",
          heading: "Kød kræver meget jord",
          text: "Alligevel giver kød, mejeriprodukter og opdrættede fisk kun 17 % af verdens kalorier. Landbrugets udvidelse er en af de vigtigste årsager til tab af natur.",
          stat: {
            lead: "Omkring",
            value: "80 %",
            label: "af verdens landbrugsjord bruges til dyrehold og dyrefoder",
          },
        },
        how: {
          _key: "how",
          heading: "Bedre alternativer til kød",
          text: "The Good Food Institute arbejder for, at alternativer til kød, æg og mælk bliver bedre og billigere. Det gør de med åben forskning, politisk arbejde og samarbejde med virksomheder.",
          image: danishImage(DANISH_IMAGES.food, "Et træ på en grøn mark i aftenlys", 0.53, 0.55),
        },
        proof: {
          _key: "proof",
          heading: "Støtte fra det offentlige",
          text: "I 2025 bidrog The Good Food Institute til, at Storbritannien prioriterede alternative proteiner, ifølge Giving Green.\n\nEffekten er mere usikker her end på andre områder og sværere at regne på.",
          stat: {
            value: "15 millioner",
            label: "pund til et britisk innovationscenter for alternative proteiner",
          },
        },
      },
    },
  },
];

export const findRecipient = (name: string) =>
  recipients.find((r) => r.names.includes(name.trim().toLowerCase()));

export const causeAreaContent: Record<CauseAreaKey, { title: Text; intro: Text }> = {
  health: {
    title: { no: "Global helse", dk: "Global sundhed og fattigdom" },
    intro: {
      no: "Tiltak som redder og forbedrer flest liv per krone.",
      dk: "Indsatser, der redder og forbedrer flest liv per krone.",
    },
  },
  animals: {
    title: { no: "Dyrevelferd", dk: "Dyrevelfærd og fødevare\u00adomstilling" },
    intro: {
      no: "Over 80 milliarder landdyr slaktes hvert år i det globale matsystemet.",
      dk: "Over 80 milliarder landdyr slagtes hvert år i det globale fødevaresystem. Arbejdet her ændrer vilkårene for mange dyr på én gang.",
    },
  },
};

/** A picture from the published page gieffektivt.no/smart-fordeling (in both Sanity datasets) */
const fundImage = (id: string, alt: string): Chapter["image"] => ({
  asset: { _ref: `image-${id}-1080x1350-png` },
  alt,
});
const FUND_IMAGES = {
  nutrition: "e53f48dd20b554c8f1adf855e25a8e4a71a5f436",
  vaccines: "62516b924dc8232f3bb7c1a716fe67eea1507ada",
  syphilis: "132cfbb91273f6b9901ccf6b0331acd66dcfdd37",
  malaria: "c62755cf3029d94b1910eb0189789651a0c8999e",
};

/**
 * Smart fordeling (GiveWell All Grants Fund): recent grants, as examples of what the fund supports.
 * Text and pictures are from gieffektivt.no/smart-fordeling (December 2026), shortened for slides;
 * the Danish is a translation. In a real report they should be read from that page in Sanity.
 */
export const fundStory: Record<ReportLocale, Chapter[]> = {
  no: [
    {
      _key: "nutrition",
      heading: "Behandling av underernæring",
      text: "I konfliktpregede områder nord i Kamerun kan ALIMA tilby befolkningen grunnleggende helsetjenester og behandling av akutt underernæring.\n\nProgrammet var tidligere støttet av USAID, men ble rammet av bistandskutt.",
      image: fundImage(FUND_IMAGES.nutrition, "Et lite barn med lue på fanget til en voksen"),
    },
    {
      _key: "vaccines",
      heading: "Barnevaksinasjon",
      text: "I avsidesliggende områder av Sør-Sudan får nå barn vaksiner som beskytter mot blant annet stivkrampe, difteri, meslinger, malaria og rotavirus.\n\nMalaria Consortium lærer opp helsearbeidere til å finne barn som har gått glipp av vaksiner, og reise med motorsykkel eller båt for å gi dem vaksinene de trenger.",
      image: fundImage(FUND_IMAGES.vaccines, "To hender gjør klar en vaksinedose"),
    },
    {
      _key: "syphilis",
      heading: "Syfilis hos gravide",
      text: "En million gravide kvinner har en aktiv syfilisinfeksjon, som kan føre til blant annet dødfødsel, hørselstap og blindhet hos barnet.\n\nEvidence Action skal teste og behandle gravide kvinner for syfilis i Elfenbenskysten.",
      image: fundImage(FUND_IMAGES.syphilis, "En helsearbeider undersøker en gravid kvinne"),
    },
    {
      _key: "malaria",
      heading: "Forebyggende malariamedisin",
      stat: { lead: "Det koster omtrent", value: "55 kr", label: "å behandle et barn" },
      text: "Barn under fem år i Kamerun fikk forebyggende medisin mot malaria i høysesongen for smitte. Tilskuddet dekket et midlertidig gap i finansiering fra USAID.",
      image: fundImage(FUND_IMAGES.malaria, "En hånd med fire tabletter og en kopp vann"),
    },
  ],
  dk: [
    {
      _key: "nutrition",
      heading: "Behandling af underernæring",
      text: "I konfliktramte områder i det nordlige Cameroun kan ALIMA tilbyde befolkningen grundlæggende sundhedsydelser og behandling af akut underernæring.\n\nProgrammet var tidligere støttet af USAID, men blev ramt af nedskæringer i bistanden.",
      image: fundImage(FUND_IMAGES.nutrition, "Et lille barn med hue på skødet af en voksen"),
    },
    {
      _key: "vaccines",
      heading: "Børnevaccination",
      text: "I afsidesliggende områder af Sydsudan får børn nu vacciner, der beskytter mod blandt andet stivkrampe, difteri, mæslinger, malaria og rotavirus.\n\nMalaria Consortium oplærer sundhedsarbejdere i at finde børn, der er gået glip af vacciner, og rejse med motorcykel eller båd for at give dem de vacciner, de har brug for.",
      image: fundImage(FUND_IMAGES.vaccines, "To hænder gør en vaccinedosis klar"),
    },
    {
      _key: "syphilis",
      heading: "Syfilis hos gravide",
      text: "En million gravide kvinder har en aktiv syfilisinfektion, som blandt andet kan føre til dødfødsel, høretab og blindhed hos barnet.\n\nEvidence Action skal teste og behandle gravide kvinder for syfilis i Elfenbenskysten.",
      image: fundImage(FUND_IMAGES.syphilis, "En sundhedsarbejder undersøger en gravid kvinde"),
    },
    {
      _key: "malaria",
      heading: "Forebyggende malariamedicin",
      text: "Børn under fem år i Cameroun fik forebyggende medicin mod malaria i højsæsonen for smitte. Bevillingen dækkede et midlertidigt hul i finansieringen fra USAID.",
      image: fundImage(FUND_IMAGES.malaria, "En hånd med fire tabletter og en kop vand"),
    },
  ],
};

export const ui = {
  no: {
    months: ["Jan", "Feb", "Mar", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Des"],
    title: (year: number) => `Året ditt i ${year}`,
    coverHeading: "Dette ga du til i",
    coverNext: "Se året ditt",
    youGave: "Du ga",
    gifts: (n: number) => (n === 1 ? "i én donasjon" : `fordelt på ${n} donasjoner`),
    whereTitle: "Du ga til",
    shareLead: "Du bidro med",
    estimate: "Tallet er et anslag basert på beregninger fra GiveWell.",
    withoutFigure: (amount: string) =>
      `${amount} av dette mangler effekttall og er ikke regnet med i tallet.`,
    withAmount: (amount: string, recipient: string) => `Med ${amount} til ${recipient}`,
    perSquare: (n: string) => `1 rute står for ${n}`,
    perRow: (amount: string, exact: boolean) => `1 rad står for ${exact ? "" : "ca. "}${amount}`,
    expected: (amount: string) => `${amount} av dette er planlagt, men ikke sendt ennå.`,
    fundTitle: "Smart fordeling",
    allWentTo: "Alt gikk til",
    fundText: (year: number) =>
      `I ${year} gikk Smart fordeling til GiveWell sitt All Grants Fund. Dermed støttet du de tiltakene som GiveWell løpende vurderer som de mest lovende og virkningsfulle.`,
    fundFlexible:
      "Det kan være organisasjonene på Topplista, nye lovende tiltak eller forskning. Fleksibiliteten gjør at støtten kan justeres raskt når behovene endrer seg.",
    fundExamples:
      "Her er noen av tiltakene som har fått støtte gjennom Smart fordeling i det siste.",
    noFigure: "Vi har ikke et pålitelig tall for hva hver krone gir her.",
    unknown: (recipient: string) => `Pengene gikk til ${recipient}.`,
    more: "Du bidro også til",
    operations: "Vårt arbeid",
    operationsText:
      "Du støttet også driften av Gi Effektivt, så flere kan gi til tiltak som virker.",
    pending: "På vei",
    pendingShare: "Ikke fordelt ennå",
    pendingText: "Disse pengene er ikke fordelt ennå. Du finner dem på Min side når de er sendt.",
    thanks: "Takk for det du gjorde i år",
    thanksText: "Vil du fortsette neste år, er en fast donasjon det enkleste.",
    thanksRecurring: "Den faste donasjonen din gjør at arbeidet kan fortsette neste år.",
    recurring: "Sett opp fast donasjon",
    other: "Annet",
  },
  dk: {
    months: ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"],
    title: (year: number) => `Dit år i ${year}`,
    coverHeading: "Dette gav du til i",
    coverNext: "Se dit år",
    youGave: "Du gav",
    gifts: (n: number) => (n === 1 ? "i én donation" : `fordelt på ${n} donationer`),
    whereTitle: "Du gav til",
    shareLead: "Du bidrog med",
    estimate: "Tallet er et skøn.",
    withoutFigure: (amount: string) =>
      `${amount} af dette mangler effekttal og er ikke regnet med i tallet.`,
    withAmount: (amount: string, recipient: string) => `Med ${amount} til ${recipient}`,
    perSquare: (n: string) => `1 felt står for ${n}`,
    perRow: (amount: string, exact: boolean) => `1 række står for ${exact ? "" : "ca. "}${amount}`,
    expected: (amount: string) => `${amount} af dette er planlagt, men endnu ikke sendt.`,
    fundTitle: "Smart fordeling",
    allWentTo: "Alt gik til",
    fundText: (year: number) =>
      `I ${year} gik Smart fordeling til GiveWells All Grants Fund. Dermed støttede du de indsatser, som GiveWell løbende vurderer som de mest lovende og virkningsfulde.`,
    fundFlexible:
      "Det kan være de anbefalede organisationer, nye lovende indsatser eller forskning. Fleksibiliteten gør, at støtten hurtigt kan justeres, når behovene ændrer sig.",
    fundExamples: "Her er nogle af de indsatser, der har fået støtte gennem fonden på det seneste.",
    noFigure: "Vi har ikke et pålideligt tal for, hvad hver krone giver her.",
    unknown: (recipient: string) => `Pengene gik til ${recipient}.`,
    more: "Du bidrog også til",
    operations: "Vores arbejde",
    operationsText:
      "Du støttede også Giv Effektivts arbejde og vækst, så flere kan give til indsatser, der virker.",
    pending: "På vej",
    pendingShare: "Ikke fordelt endnu",
    pendingText: "Disse penge er ikke fordelt endnu. Du finder dem på Min side, når de er sendt.",
    thanks: "Tak for det, du gjorde i år",
    thanksText: "Vil du fortsætte næste år, er en fast donation det nemmeste.",
    thanksRecurring: "Din faste donation gør, at arbejdet kan fortsætte næste år.",
    recurring: "Opret fast donation",
    other: "Andet",
  },
};
