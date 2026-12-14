import {
  ORG_CAUSE,
  ORG_KEYS,
  type CauseKey,
  type Effects,
  type OrgKey,
  type ValueKey,
} from "./model";

/**
 * Giverreisen: the texts of the quiz, and the points each answer gives (see model.ts).
 *
 * Kept as plain data so that the texts can later move to Sanity as a block (questions, options and
 * points as fields), and so that a fundraiser can read and adjust the whole journey in one place.
 *
 * Numbers in the texts: {AMF} and {MC} are replaced with the latest cost per output from the
 * impact API (the same numbers as the intervention widget), with the figures here as a fallback.
 * Sources are listed with each reveal, so the claims can be checked before anything goes live.
 */

export type Option = {
  id: string;
  label: string;
  effects?: Effects;
  /** Shown first in the reveal when this option is chosen */
  reply?: string;
};

export type Reveal = {
  title: string;
  body: string[];
  /** A photo the site already uses, shown with the answer */
  image?: RevealImage;
  source?: string;
  link?: { label: string; href: string };
};

export type RevealImage = {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
};

/** The latest cost per output, used in the texts and to check the price question */
export type Costs = { AMF?: number; MC?: number };
export const FALLBACK_COSTS: Required<Costs> = { AMF: 57, MC: 67 };

type StepBase = {
  id: string;
  eyebrow: string;
  title: string;
  body?: string[];
  /** Left out for an efficiency seeker, whose split does not depend on it */
  skipWhenEfficient?: boolean;
  /** Only asked when the donation widget takes donations for an organization in this cause area */
  cause?: CauseKey;
};

type Story = { beats: string[]; note?: string };

export type ChoiceStep = StepBase & {
  kind: "choice";
  /** Story beats shown one by one before the question */
  story?: Story;
  question?: string;
  options: Option[];
  /** Up to this many options; 1 is a single choice */
  maxSelect: number;
  reveal?: Reveal;
};

export type GuessStep = StepBase & {
  kind: "guess";
  story?: Story;
  question?: string;
  options: Option[];
  /** The right answer, or how to find it from the latest costs */
  correct: string | ((costs: Required<Costs>) => string);
  /** Wrong, but closer than most people get */
  close?: string[];
  verdicts: { correct: string; close?: string; wrong: string };
  reveal: Reveal;
};

export type DilemmaStep = StepBase & {
  kind: "dilemma";
  pairs: { id: string; a: Option; b: Option }[];
  reveal?: Reveal;
};

export type Step = ChoiceStep | GuessStep | DilemmaStep;

export const INTRO = {
  question: "Hvem vil du hjelpe – og hvordan hjelper du mest?",
  lead: "Svar på noen korte spørsmål, lær litt underveis, og få et forslag til hvordan du kan fordele givingen din mellom organisasjonene på topplista vår.",
  facts: ["Rundt 5 minutter", "Ingen svar lagres", "Du bestemmer alltid selv"],
  start: "Start reisen",
};

export const HEART_STEP = "hjertesak";
export const EFFICIENT_OPTION = "effektivitetsjeger";

export const STEPS: Step[] = [
  {
    id: "motivasjon",
    kind: "choice",
    eyebrow: "Utgangspunktet",
    title: "Hva får deg til å ville gi?",
    body: ["Velg opptil to. Det finnes ingen feil svar."],
    maxSelect: 2,
    options: [
      {
        id: "liv",
        label: "Å redde liv – særlig barns",
        effects: { orgs: { AMF: 2, MC: 2, NI: 1, HKI: 1 }, values: ["lives"] },
      },
      {
        id: "verdighet",
        label: "At mennesker selv får bestemme over sitt eget liv",
        effects: { orgs: { GD: 4 }, values: ["autonomy"] },
      },
      {
        id: "sikkerhet",
        label: "Å være sikker på at pengene faktisk virker",
        effects: { orgs: { AMF: 1, MC: 1, HKI: 1, AGF: 1, THL: 1 }, values: ["evidence"] },
      },
      {
        id: "lidelse",
        label: "Å redusere lidelse – uansett hvem som lider",
        effects: { orgs: { THL: 1 }, values: ["suffering"] },
      },
      {
        id: "framtid",
        label: "En bedre verden for dem som kommer etter oss",
        effects: { orgs: { GFI: 1 }, values: ["future"] },
      },
    ],
  },
  {
    id: "dammen",
    kind: "choice",
    eyebrow: "Nærhet",
    title: "Barnet i dammen.",
    story: {
      beats: [
        "Du går forbi en dam på vei til jobb. Et lite barn har falt uti og holder på å drukne.",
        "Du kan vade ut og redde barnet. Men da blir klærne og skoene dine ødelagt. Det koster deg kanskje 3 000 kroner.",
        "Nesten alle sier at de selvsagt ville reddet barnet. Så kommer spørsmålet:",
      ],
    },
    question:
      "Hva om barnet var 6 000 kilometer unna – og du kunne bidra til å redde det ved å gi pengene i stedet?",
    maxSelect: 1,
    options: [
      {
        id: "like-viktig",
        label: "Det er like viktig",
        effects: { values: ["impartial"] },
        reply: "Da tenker du som mange filosofer: et liv er like mye verdt uansett hvor det leves.",
      },
      {
        id: "foles-annerledes",
        label: "Det føles annerledes, men det er like viktig",
        effects: { values: ["impartial"] },
        reply:
          "Det er et ærlig svar. Avstand endrer hvor sterkt vi føler – men ikke hvor mye livet betyr for den som lever det.",
      },
      {
        id: "naerhet",
        label: "Nærhet betyr noe for meg",
        reply:
          "Det er en helt vanlig følelse, og et ærlig svar. Neste steg handler om nettopp det: å komme nærmere dem vi kan hjelpe.",
      },
    ],
    reveal: {
      title: "Vi kan hjelpe – også langt unna.",
      body: [
        "Tankeeksperimentet er filosofen Peter Singers. Det viser noe som er lett å glemme: vi kan faktisk gjøre en forskjell for mennesker vi aldri møter.",
        "Gjennom de mest effektive organisasjonene koster det i gjennomsnitt rundt 30 000–60 000 kroner å redde et liv. Det skjer ikke i ett øyeblikk ved en dam, men gjennom mange myggnett og medisinkurer.",
      ],
      source:
        "Peter Singer, «Famine, Affluence, and Morality» (1972). GiveWell anslår 3 000–5 500 dollar per reddet liv for topporganisasjonene sine.",
    },
  },
  {
    id: "amina",
    kind: "guess",
    eyebrow: "Én av mange",
    title: "Tenk deg Amina.",
    story: {
      beats: [
        "Tenk deg en jente på tre år i en landsby i Nord-Nigeria. Vi kaller henne Amina. Det er regntid, og myggen er overalt.",
        "En kveld får hun høy feber. Nærmeste helsestasjon ligger to timer unna til fots. Moren bærer henne hele veien.",
        "Amina overlever. Men malaria er en av de vanligste dødsårsakene for barn under fem år der hun bor – og forskjellen ligger ofte i noe så enkelt som et myggnett eller forebyggende medisin i regntiden.",
      ],
      note: "Amina er et sammensatt eksempel, bygd på typiske situasjoner der Malaria Consortium og Against Malaria Foundation jobber.",
    },
    question:
      "Hva tror du det koster å beskytte et barn som Amina mot malaria gjennom en hel regntid?",
    options: [
      { id: "under-100", label: "Under 100 kroner" },
      { id: "1000", label: "Rundt 1 000 kroner" },
      { id: "10000", label: "Rundt 10 000 kroner" },
    ],
    // Should the cost pass 100 kr, the options need new amounts (FORSLAG.md, før lansering)
    correct: (costs) => (costs.MC < 100 ? "under-100" : costs.MC < 3000 ? "1000" : "10000"),
    verdicts: { correct: "Riktig!", wrong: "Mange gjetter høyere." },
    reveal: {
      title: "Rundt {MC} kroner.",
      body: [
        "Forebyggende malariamedisin fra Malaria Consortium koster rundt {MC} kroner per barn for en hel regntid, ifølge de siste anslagene. Et myggnett fra Against Malaria Foundation koster rundt {AMF} kroner og beskytter en til to personer i flere år.",
        "Selv små beløp gjør altså en konkret forskjell for et barn som Amina.",
      ],
      // The photo of the «Beskytt et barn mot malaria» gift card (Sanity, dev dataset). A boy, so
      // that nobody takes him for Amina. Before launch: an image field in the Sanity block instead.
      image: {
        src: "https://cdn.sanity.io/images/vf0df6h3/dev/8a21210cbf56fbf373e4658acc87563c0b8849e6-3137x2698.jpg",
        width: 3137,
        height: 2698,
        alt: "En smilende gutt og en smilende kvinne i gult hodeplagg sitter sammen utenfor et hus.",
        caption: "Fra Malaria Consortiums arbeid i Nigeria.",
      },
      source:
        "Gi Effektivts effektberegninger, basert på GiveWells kostnadsanslag. Oppdateres jevnlig.",
    },
  },
  {
    id: "forskjell",
    kind: "guess",
    eyebrow: "Ikke all hjelp er lik",
    title: "Hva tror du betyr mest for hvor mye godt en gave gjør?",
    options: [
      { id: "admin", label: "At lite går til administrasjon" },
      { id: "kjent", label: "At organisasjonen er stor og kjent" },
      { id: "tiltak", label: "Hvilket tiltak pengene går til" },
    ],
    correct: "tiltak",
    verdicts: { correct: "Riktig!", wrong: "Det tror mange." },
    reveal: {
      title: "Hva pengene gjør, betyr mest.",
      body: [
        "Hvor mye som går til administrasjon, sier lite om hvor mye godt en gave gjør. Det som betyr mest, er hvilket tiltak pengene går til: for samme beløp kan ett tiltak beskytte langt flere barn mot sykdom enn et annet.",
        "Folk flest tror at de mest effektive organisasjonene oppnår 1,5 til 2 ganger så mye per krone som en gjennomsnittlig. Ekspertene som ble spurt i samme studie, anslo at forskjellen er langt større. Nøyaktig hvor stor den er, er usikkert – men da deltakerne fikk vite at forskjellene er store, ga langt flere alt til den mest effektive organisasjonen.",
        "Det er derfor vi bare anbefaler organisasjoner som er grundig vurdert. Alle forslagene du får på slutten, kommer fra topplista vår – uansett hva du svarer.",
      ],
      source:
        "Caviola mfl. (2014), «The evaluability bias in charitable giving: Saving administration costs or saving lives?», Judgment and Decision Making 9(4). Caviola mfl. (2020), «Donors vastly underestimate differences in charities' effectiveness», Judgment and Decision Making 15(4).",
      link: { label: "Les om metoden vår", href: "/var-metode" },
    },
  },
  {
    id: HEART_STEP,
    kind: "choice",
    eyebrow: "Din hjertesak",
    title: "Er det noe du brenner spesielt for?",
    body: ["Alle alternativene er tiltak på topplista vår."],
    maxSelect: 1,
    options: [
      {
        id: "hjerte-malaria",
        label: "Kampen mot malaria",
        effects: { heart: ["AMF", "MC"], values: ["lives"] },
        reply: "Da får kampen mot malaria en fast plass i forslaget ditt.",
      },
      {
        id: "hjerte-barn",
        label: "Vaksiner og vitaminer til de minste barna",
        effects: { heart: ["NI", "HKI"], values: ["lives"] },
        reply: "Da får vaksiner og vitaminer til de minste barna en fast plass i forslaget ditt.",
      },
      {
        id: "hjerte-modre",
        label: "Mødre og nyfødte",
        effects: { heart: ["GDMB"], values: ["autonomy"] },
        reply:
          "Da får mødre og nyfødte en fast plass i forslaget ditt, gjennom GiveDirectlys program for gravide og nybakte mødre.",
      },
      {
        id: "hjerte-fattigdom",
        label: "Familier i ekstrem fattigdom",
        effects: { heart: ["GD"], values: ["autonomy"] },
        reply: "Da får familier i ekstrem fattigdom en fast plass i forslaget ditt.",
      },
      {
        id: "hjerte-ingen",
        label: "Ikke noe spesielt",
        reply: "Helt greit. Da bygger vi forslaget på resten av svarene dine.",
      },
      {
        id: EFFICIENT_OPTION,
        label:
          "Jeg er effektivitetsjeger: Jeg gir like mye uansett hva pengene går til, så lenge de gjør mest mulig godt.",
        effects: { efficient: true, values: ["effect"] },
        reply:
          "Da gjør vi det enkelt. Siden du gir like mye uansett, er det effekten per krone som teller. Global helse går til GiveWell All Grants Fund – Gi Effektivts smarte fordeling – og vi hopper over spørsmålene om hvilke organisasjoner du liker best.",
      },
    ],
    reveal: {
      title: "Effekt ganger hvor mye du gir.",
      body: [
        "Vi i Gi Effektivt er opptatt av effekt. Men hvor mye godt givingen din gjør til sammen, avhenger av to ting: hvor mye hver krone utretter, og hvor mye du gir – også over tid.",
        "Mellom en typisk organisasjon og de beste kan forskjellen være svært stor. Mellom organisasjonene på topplista er den mye mindre. Gir du mer, eller lenger, fordi du brenner for saken, kan det veie tyngre.",
      ],
      source:
        "Caviola og Greene (2023), Science Advances: Da folk fikk dele mellom en favoritt og en svært effektiv organisasjon, gikk mer til den effektive, uten at de ga mindre totalt.",
    },
  },
  {
    id: "dilemmaer",
    kind: "dilemma",
    eyebrow: "Dine verdier",
    title: "Hva ville du valgt?",
    body: [
      "Begge alternativene er gode, og alle står på topplista. Velg det som ligger nærmest deg.",
    ],
    skipWhenEfficient: true,
    pairs: [
      {
        id: "kontanter-eller-helse",
        a: {
          id: "kontanter",
          label: "Gi familier i ekstrem fattigdom penger, så de selv bestemmer hva de trenger mest",
          effects: { orgs: { GD: 4 }, values: ["autonomy"] },
        },
        b: {
          id: "helse",
          label: "Gi barn malariamedisin, vaksiner og vitaminer som beviselig redder liv",
          effects: { orgs: { MC: 2, NI: 1, HKI: 1 }, values: ["lives"] },
        },
      },
      {
        id: "sikkert-eller-system",
        a: {
          id: "sikkert",
          label: "Velprøvde tiltak med svært sterk dokumentasjon",
          effects: { orgs: { AMF: 2, MC: 1, HKI: 1, THL: 1 }, values: ["evidence"] },
        },
        b: {
          id: "system",
          label: "Mer usikre satsinger som kan endre hele systemer",
          effects: { orgs: { AGF: 2, GFI: 2 }, values: ["systemic"] },
        },
      },
      {
        id: "selv-eller-eksperter",
        a: {
          id: "selv",
          label: "Jeg vil selv velge hvilke organisasjoner som får pengene",
        },
        b: {
          id: "eksperter",
          label: "La ekspertene fordele pengene dit behovet er størst akkurat nå",
          effects: { orgs: { AGF: 6 }, values: ["trust"] },
        },
      },
    ],
  },
  {
    id: "dyr",
    kind: "choice",
    cause: "animals",
    eyebrow: "Hvem teller?",
    title: "Hvor mye vekt vil du gi dyrs lidelse i givingen din?",
    body: [
      "Rundt 80 milliarder landdyr slaktes hvert år i verden, og mange av dem har levd i industrielt landbruk. The Humane League og Good Food Institute jobber for å redusere denne lidelsen i stor skala.",
    ],
    maxSelect: 1,
    options: [
      { id: "dyr-ingen", label: "Jeg vil konsentrere meg om mennesker" },
      {
        id: "dyr-litt",
        label: "Litt",
        effects: { causes: { animals: 7 }, values: ["suffering"] },
      },
      {
        id: "dyr-en-del",
        label: "En god del",
        effects: { causes: { animals: 25 }, values: ["suffering"] },
      },
      {
        id: "dyr-like-mye",
        label: "Like mye som menneskers lidelse",
        effects: { causes: { animals: 60 }, values: ["suffering", "impartial"] },
      },
    ],
    reveal: {
      title: "Et spørsmål uten fasitsvar.",
      body: [
        "Hvordan vi skal veie dyrs lidelse mot menneskers, er et av de vanskeligste spørsmålene i etikken. Vi gir deg ikke svaret – men vi sørger for at pengene gjør mest mulig ut fra det du mener.",
      ],
      source: "FAOSTAT (antall slaktede landdyr per år).",
      link: { label: "Les mer om moralske vekter", href: "/moralske-vekter" },
    },
  },
  {
    id: "klima",
    kind: "choice",
    cause: "climate",
    eyebrow: "Framtiden",
    title: "Hvor viktig er klima for deg i givingen?",
    body: [
      "Klimaendringene rammer de fattigste hardest. Clean Air Task Force jobber med politikk og teknologi som kan kutte utslipp i stor skala.",
    ],
    maxSelect: 1,
    options: [
      { id: "klima-ikke", label: "Ikke en del av givingen min" },
      { id: "klima-litt", label: "Litt", effects: { causes: { climate: 7 }, values: ["future"] } },
      {
        id: "klima-viktig",
        label: "Viktig",
        effects: { causes: { climate: 18 }, values: ["future"] },
      },
      {
        id: "klima-svaert",
        label: "Svært viktig",
        effects: { causes: { climate: 35 }, values: ["future", "systemic"] },
      },
    ],
  },
];

/** step id → chosen option ids (a dilemma step: one per pair, in pair order) */
export type Answers = Record<string, string[]>;

export const isEfficient = (answers: Answers) =>
  (answers[HEART_STEP] ?? []).includes(EFFICIENT_OPTION);

/**
 * The steps this donor goes through, given the answers so far and the organizations the widget
 * takes donations for: the questions about animals and climate only when it has some there
 */
export const activeSteps = (answers: Answers, available: readonly OrgKey[] = ORG_KEYS): Step[] =>
  STEPS.filter(
    (step) =>
      !(step.skipWhenEfficient && isEfficient(answers)) &&
      (!step.cause || available.some((org) => ORG_CAUSE[org] === step.cause)),
  );

export const optionsOf = (step: Step): Option[] =>
  step.kind === "dilemma" ? step.pairs.flatMap((p) => [p.a, p.b]) : step.options;

/**
 * The options shown: a heart cause none of whose organizations the widget takes donations for now
 * is left out, since its promise ("får en fast plass i forslaget ditt") could not be kept.
 */
export const offeredOptions = (
  step: ChoiceStep | GuessStep,
  available: readonly OrgKey[],
): Option[] =>
  step.options.filter(
    (o) => !o.effects?.heart || o.effects.heart.some((org) => available.includes(org)),
  );

/** The effects of every chosen option, in the order of the steps (skipped steps do not count) */
export const effectsOf = (answers: Answers, available: readonly OrgKey[] = ORG_KEYS): Effects[] =>
  activeSteps(answers, available).flatMap((step) => {
    const chosen = answers[step.id] ?? [];
    const options = optionsOf(step);
    return chosen
      .map((id) => options.find((o) => o.id === id)?.effects)
      .filter((e): e is Effects => Boolean(e));
  });

/** The heart cause the donor chose, for "Hjertesaken din – … – har fått en fast plass" */
export const heartLabel = (answers: Answers): string | undefined => {
  const step = STEPS.find((s) => s.id === HEART_STEP);
  const option = step && optionsOf(step).find((o) => o.id === answers[HEART_STEP]?.[0]);
  if (!option?.effects?.heart) return undefined;
  return option.label.charAt(0).toLowerCase() + option.label.slice(1);
};

export const VALUE_LABELS: Record<ValueKey, string> = {
  lives: "å redde liv",
  autonomy: "verdighet og egne valg",
  evidence: "dokumentert effekt",
  suffering: "å redusere all lidelse",
  future: "framtidige generasjoner",
  impartial: "at alle liv teller likt",
  systemic: "å endre systemer",
  trust: "å la ekspertene fordele",
  effect: "at pengene gjør mest mulig godt",
};

export type OrgInfo = {
  name: string;
  /** What the money does, in a few words */
  what: string;
  /** Why it fits, by the values it answers to; the first is used when no answer gave a reason */
  why: Partial<Record<ValueKey, string>>;
  /** From the impact API: shortDescription of one output, for "≈ 12 myggnett" */
  unit?: string;
  /** Whose cost per output to use, when it is another organization's */
  costKey?: OrgKey;
  /** Used when the impact API has no estimate */
  fallbackCost?: number;
  href: string;
};

export const ORG_INFO: Record<OrgKey, OrgInfo> = {
  AMF: {
    name: "Against Malaria Foundation",
    what: "Myggnett som beskytter familier mot malaria",
    why: {
      lives: "Et av de mest kostnadseffektive tiltakene for å redde barns liv.",
      evidence: "Svært godt dokumentert, og sjekker med stikkprøver at nettene blir brukt.",
    },
    unit: "myggnett",
    fallbackCost: FALLBACK_COSTS.AMF,
    href: "/against-malaria-foundation",
  },
  MC: {
    name: "Malaria Consortium",
    what: "Forebyggende malariamedisin til barn i regntiden",
    why: {
      lives: "Beskytter de mest utsatte barna i den farligste perioden.",
      evidence: "Effekten er målt i en rekke store studier.",
    },
    unit: "barn beskyttet en sesong",
    fallbackCost: FALLBACK_COSTS.MC,
    href: "/malaria-consortium",
  },
  HKI: {
    name: "Helen Keller International",
    what: "A-vitamintilskudd som redder barns liv",
    why: {
      lives: "Svært billig per barn, og reduserer barnedødelighet.",
      evidence: "Vurdert som et av de mest kostnadseffektive tiltakene av GiveWell.",
    },
    unit: "barn med A-vitamintilskudd",
    fallbackCost: 19,
    href: "/helen-keller-international",
  },
  NI: {
    name: "New Incentives",
    what: "Små kontantbeløp som får familier til å vaksinere barna sine",
    why: {
      lives: "Vaksiner beskytter barn mot dødelige sykdommer.",
      autonomy: "Familiene får et lite beløp de selv bestemmer over.",
    },
    unit: "barn vaksinert",
    fallbackCost: 1400,
    href: "/new-incentives",
  },
  GD: {
    name: "GiveDirectly",
    what: "Kontanter direkte til familier i ekstrem fattigdom",
    why: {
      autonomy: "Familiene bestemmer selv hva de trenger mest.",
      evidence: "Kontantoverføringer er blant de best studerte tiltakene mot fattigdom.",
    },
    unit: "dollar rett til familiene",
    fallbackCost: 12,
    href: "/givedirectly",
  },
  GDMB: {
    name: "GiveDirectly Moms and Babies",
    what: "Kontanter til gravide og mødre med nyfødte i ekstrem fattigdom",
    why: {
      autonomy: "Mødrene bestemmer selv hva familien trenger mest.",
      evidence: "Bygger på GiveDirectlys godt studerte kontantoverføringer.",
    },
    unit: "dollar rett til familiene",
    costKey: "GD",
    fallbackCost: 12,
    href: "/givedirectly",
  },
  AGF: {
    name: "GiveWell All Grants Fund",
    what: "GiveWell sender pengene dit de gjør mest nytte akkurat nå",
    why: {
      effect: "Gi Effektivts smarte fordeling innen global helse.",
      trust: "Eksperter som jobber med dette på heltid, tar valgene for deg.",
      systemic: "Støtter også nye og lovende tiltak som ennå ikke er store.",
      evidence: "Bygger på de grundigste analysene som finnes på feltet.",
    },
    href: "/smart-fordeling",
  },
  THL: {
    name: "The Humane League",
    what: "Kampanjer som får store selskaper til å bedre forholdene for dyr",
    why: {
      effect: "En del av Gi Effektivts smarte fordeling innen dyrevelferd.",
      suffering: "Hver kampanje kan berøre millioner av dyr.",
      evidence: "Anbefalt av Animal Charity Evaluators år etter år.",
    },
    href: "/topplista",
  },
  GFI: {
    name: "Good Food Institute",
    what: "Fremmer alternativer til kjøtt fra industrielt landbruk",
    why: {
      effect: "En del av Gi Effektivts smarte fordeling innen dyrevelferd.",
      systemic: "Angriper årsaken: hvordan maten vår produseres.",
      future: "Kan redusere både dyrelidelse og utslipp på sikt.",
      suffering: "Færre dyr i industrielt landbruk.",
    },
    href: "/topplista",
  },
  CATF: {
    name: "Clean Air Task Force",
    what: "Klimapolitikk og teknologi som kutter utslipp i stor skala",
    why: {
      effect: "Gi Effektivts smarte fordeling innen klima.",
      future: "Jobber med de største utslippskildene globalt.",
      systemic: "Påvirker politikk og teknologi, ikke enkeltprosjekter.",
    },
    href: "/topplista",
  },
};

export const CAUSE_LABELS = {
  health: "Global helse og fattigdom",
  animals: "Dyrevelferd",
  climate: "Klima",
} as const;

export const RESULT = {
  eyebrow: "Ditt forslag",
  title: "Din fordeling.",
  listOnly:
    "Her er et forslag til hvordan du kan fordele givingen din – bare blant organisasjoner på topplista vår.",
  heartBadge: "Din hjertesak",
  efficient:
    "Du vil at pengene skal gjøre mest mulig godt. Derfor følger forslaget Gi Effektivts smarte fordeling: Global helse går til GiveWell All Grants Fund, der GiveWell til enhver tid sender pengene dit de gjør mest nytte.",
  /** Followed by the other cause areas in the suggestion, e.g. "Klima" or "Dyrevelferd og klima" */
  efficientOther: "følger også standardfordelingen vår.",
  adjustHint:
    "Dette er et forslag. Juster med glidebryterne – de andre organisasjonene tilpasser seg automatisk.",
  amountTitle: "Hvor mye vil du gi?",
  frequencyLabel: "Hvor ofte?",
  frequencyMissing: "Velg om du vil gi hver måned eller én gang.",
  amountMissing: "Velg eller skriv inn et beløp.",
  monthly: "Hver måned",
  once: "Én gang",
  impactNote:
    "Tallene ved hver organisasjon er anslag basert på de siste kostnadstallene. Organisasjonene bruker pengene der de trengs mest, så se på dem som en illustrasjon.",
  give: "Gi med denne fordelingen",
  copy: "Kopier lenke til fordelingen",
  copied: "Lenken er kopiert",
  restart: "Ta reisen på nytt",
  reset: "Tilbakestill til forslaget",
  showAll: "Legg til flere organisasjoner",
  privacy: "Svarene dine lagres ikke. Alt skjer i nettleseren din.",
  recurringNudge:
    "Faste månedlige gaver gir organisasjonene forutsigbarhet, og du kan endre eller stoppe når som helst på Min side.",
};
