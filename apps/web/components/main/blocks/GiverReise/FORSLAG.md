# Forslag: Giverreisen – en verdiquiz under «Hvordan gi»

_Prototype, desember 2026. Laget lokalt for testing; ingenting er sendt til Sanity. Se «Dele med teamet» for hvordan teamet kan teste den._

## Kort fortalt

Giverreisen er en kort reise på åtte steg på gieffektivt.no (sju for den som er «effektivitetsjeger»). Giveren møter én person, gjetter på hva det koster å hjelpe henne, lærer at det er tiltaket – ikke administrasjonskostnadene – som avgjør hvor mye godt en gave gjør, velger en hjertesak, tar stilling til noen verdivalg og får til slutt et forslag til fordeling i prosent mellom organisasjonene på topplista. Forslaget kan justeres med glidebrytere. Knappen «Gi med denne fordelingen» åpner donasjonswidgeten med fordelingen, beløpet og valget mellom fast og engangs ferdig utfylt. Derfra er det widgetens vanlige vei: giveren oppgis eller kjennes igjen på e-post, og gaven registreres som fast avtale eller engangsgave med akkurat den fordelingen (testet hele veien til databasen, se «Overlevering til donasjonswidgeten»).

Uansett hva giveren svarer, går pengene bare til organisasjoner vi anbefaler. Svarene avgjør bare blandingen.

## Hypotesen, og hva forskningen sier om den

**Hypotese:** Når giveren kommer tettere på lidelsen og selv tar verdivalg, blir engasjementet større, og flere gir mer – så lenge pengene havner hos effektive organisasjoner.

Forskningen støtter hovedideen, med noen viktige nyanser (detaljer og kilder i [FORSKNING.md](./FORSKNING.md)):

| Funn                                                                                                                                                                                                                                                                                                                                   | Hva det betyr for designet                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Én identifiserbar person gir mer giving enn statistikk, og medfølelsen faller allerede ved to (Small mfl. 2007; Västfjäll mfl. 2014).                                                                                                                                                                                                  | Vi starter med Amina og går rett videre til hva det koster å beskytte et barn som henne.                                                                                                                                    |
| **Men:** Statistikk vist sammen med én person ga mindre ($1,43) enn personen alene ($2,38). Å forklare folk skjevheten gjorde dem gjerrigere ($2,83 → $1,36) (Small mfl. 2007).                                                                                                                                                        | Ingen dødstall rett etter historien, og quizen sier aldri «følelsene dine lurer deg».                                                                                                                                       |
| Folk tror de beste organisasjonene er 1,5–2 ganger bedre enn snittet; ekspertene anslår langt mer. Når de fikk vite det, ga langt flere alt til den mest effektive (37 % → 56 %) (Caviola mfl. 2020). Folk legger vekt på administrasjonskostnader fordi de er lette å vurdere, ikke fordi de sier mest om effekt (Caviola mfl. 2014). | Gjettesteg om hva som betyr mest: administrasjon, størrelse eller tiltaket. Ingen fast faktor («100 ganger»), siden den er usikker.                                                                                         |
| Singers «barnet i dammen» øker giving omtrent like mye som et bilde av ett barn (Lindauer mfl. 2020).                                                                                                                                                                                                                                  | Dammen er steg 2.                                                                                                                                                                                                           |
| Splitt mellom noe man brenner for og en effektiv organisasjon gir 76 % mer til den effektive, uten at totalen faller (Caviola & Greene 2023).                                                                                                                                                                                          | Resultatet er en splitt i prosent, og hjertesaken får en fast plass.                                                                                                                                                        |
| Konkrete detaljer øker giving (Cryder mfl. 2013); tung vitenskapelig evidens kan virke mot sin hensikt for små givere (Karlan & Wood 2017).                                                                                                                                                                                            | «≈ 53 myggnett per år» ved hver organisasjon; kildene ligger i liten skrift.                                                                                                                                                |
| Forhåndsavkryssede faste trekk gir mange refusjonskrav (Posner mfl. 2023). «Gi mer i morgen» virker (Breman 2011).                                                                                                                                                                                                                     | Fast eller engangs er et aktivt valg; ingenting er forhåndsvalgt.                                                                                                                                                           |
| Traumebilder virker på kort sikt, men bryter Dóchas-retningslinjene og kan skade tilliten.                                                                                                                                                                                                                                             | Ingen lidelsesbilder. Amina er et tenkt eksempel fra første setning. Det eneste fotoet er et positivt bilde fra Malaria Consortiums arbeid som siden allerede bruker, vist sammen med svaret. Fortellinger kan hoppes over. |

**Effekt ganger volum.** Total effekt er hva hver krone utretter, ganget med hvor mye som blir gitt – også over tid. Mellom en typisk organisasjon og de beste kan forskjellen være svært stor, selv om ingen kan si nøyaktig hvor stor; det veier ingen motivasjon opp for. Men mellom organisasjonene på topplista er forskjellene mye mindre, og der kan det at giveren brenner for saken (og derfor gir mer og lenger) veie tyngre. Derfor er budskapet «velg det som motiverer deg, blant tiltak som virker», og hjertesaken får en fast del av forslaget. Den som sier at de gir like mye uansett, får rett og slett den mest effektive fordelingen.

**Det viktigste forbeholdet:** Vi fant ingen kontrollerte studier av donasjonsquizer. At quizen øker giving, er en hypotese som må testes (se «Måling»).

## Reisen, steg for steg

| #   | Steg                   | Hva giveren gjør                                                                                                                                                       | Hvorfor                                                                  |
| --- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| –   | Intro (i sideheaderen) | Ser hva som venter: ca. 5 minutter, ingen svar lagres, ender med et forslag                                                                                            | Åpenhet om at det ender med en anbefaling                                |
| 1   | Utgangspunktet         | Velger opptil to grunner til å gi                                                                                                                                      | Aktivt verdivalg, eierskap                                               |
| 2   | Barnet i dammen        | Leser en kort fortelling, svarer på om avstand betyr noe                                                                                                               | Nærhet; svaret får et personlig svar tilbake                             |
| 3   | Tenk deg Amina         | Leser historien (eller hopper over), gjetter hva det koster å beskytte et barn som henne en regntid. Svaret vises med et foto fra Malaria Consortiums arbeid i Nigeria | Én person, og at små beløp hjelper; tallet hentes live fra effekt-API-et |
| 4   | Ikke all hjelp er lik  | Gjetter hva som betyr mest for hvor mye godt en gave gjør: lav administrasjon, at organisasjonen er stor og kjent, eller tiltaket                                      | Effektforskjeller og administrasjonsmyten, uten en usikker fast faktor   |
| 5   | Din hjertesak          | Velger en sak (malaria, vaksiner og vitaminer, mødre og nyfødte, ekstrem fattigdom), «ikke noe spesielt», eller «effektivitetsjeger»                                   | Effekt ganger volum (se over)                                            |
| 6   | Dine verdier           | Tre dilemmaer: kontanter/helse, sikkert/systemendring, selv/eksperter. Hoppes over for effektivitetsjegere                                                             | Fordelingen innen global helse                                           |
| 7   | Hvem teller?           | Hvor mye vekt dyrs lidelse skal ha                                                                                                                                     | Andel til dyrevelferd; lenke til «Moralske vekter»                       |
| 8   | Framtiden              | Hvor viktig klima er                                                                                                                                                   | Andel til klima                                                          |
| –   | Din fordeling          | Ser forslaget og hvorfor, justerer, velger beløp og hvor ofte, åpner widgeten                                                                                          | Konvertering                                                             |

Gjettestegene viser svaret med en gang man velger. Feil svar møtes med «Mange gjetter høyere/lavere», ikke med gjennomstreking.

## Hvordan forslaget regnes ut

All logikk ligger i `model.ts`. Poengene hvert svar gir står ved svaret i `content.ts`, så fagfolk kan lese og justere dem uten å røre koden.

1. **Formålene:** Startpunktet er global helse. Andelen til dyr og klima bestemmes _bare_ av steg 7 og 8, og «nei» betyr 0 – også om giveren har valgt «lidelse» eller «framtid» tidligere. «Like mye som menneskers lidelse» gir 50/50 mellom helse og dyr.
2. **Organisasjonene:** Klima får Clean Air Task Force. Dyr får den av The Humane League og Good Food Institute med flest poeng. Global helse får resten av plassene, høyst tre og høyst fire organisasjoner totalt.
3. **Hjertesaken** får 40 % av helsedelen fast (delt hvis saken har to organisasjoner). Resten av helsedelen fordeles etter poeng, hjertesaken medregnet.
4. **Effektivitetsjegeren** får Gi Effektivts standardfordeling (det widgeten kaller «Smart fordeling»): 100 % GiveWell All Grants Fund innen helse, 50/50 The Humane League og Good Food Institute innen dyr, 100 % Clean Air Task Force innen klima. Dilemmaene hoppes over, siden de bare velger organisasjoner.
5. **Små andeler:** Organisasjoner under 10 % tas ut, og andelen går til de andre i samme formål. Unntak: den eneste organisasjonen i et formål giveren ba om (ellers ville et «litt» til klima forsvunnet), og hjertesaken. Alt rundes til hele prosent som blir nøyaktig 100.
6. **Forklaringen** («Du legger vekt på …») bygges fra svarene bak de største postene, så den forklarer fordelingen giveren faktisk ser.
7. **Bare det widgeten tar imot:** Quizen leser organisasjonene fra samme API-kall som widgeten (`widget.causeAreas`). En organisasjon som er inaktiv, ligger i et inaktivt formål eller mangler, blir aldri foreslått. Et formål uten noen slike organisasjoner gir andelen sin til de andre, og en hjertesak uten noen slike organisasjoner vises ikke som valg. I dag er alle ti aktive.

Organisasjonene som kan foreslås: AMF, Malaria Consortium, Helen Keller, New Incentives, GiveDirectly, GiveDirectly Moms and Babies, GiveWell All Grants Fund, The Humane League, Good Food Institute og Clean Air Task Force.

`content.test.ts` går gjennom alle 34 560 svarkombinasjoner og sjekker reglene over for hver av dem. Over alle kombinasjonene er Helen Keller med i 18 % og New Incentives i 17 % (før: 3 % og 21 %, avgjort av et tilfeldig poeng).

Eksempler fra testprofiler:

| Profil                                         | Forslag                                                                      |
| ---------------------------------------------- | ---------------------------------------------------------------------------- |
| Vil redde liv, sikker effekt                   | Malaria Consortium 39 %, AMF 35 %, Helen Keller 26 %                         |
| Hjertesak malaria                              | Malaria Consortium 44 %, AMF 41 %, Helen Keller 15 %                         |
| Hjertesak mødre og nyfødte, litt klima         | GiveDirectly Moms and Babies 36 %, GiveDirectly 30 %, AMF 24 %, CATF 10 %    |
| Stoler på ekspertene                           | GiveWell All Grants Fund 41 %, Malaria Consortium 32 %, AMF 27 %             |
| Effektivitetsjeger                             | GiveWell All Grants Fund 100 %                                               |
| Effektivitetsjeger, dyr like mye, klima viktig | GiveWell 43 %, The Humane League 22 %, Good Food Institute 22 %, CATF 13 %   |
| Dyrs lidelse teller like mye                   | The Humane League 50 %, Malaria Consortium 20 %, AMF 17 %, Helen Keller 13 % |
| Framtid og klima svært viktig                  | GiveWell 39 %, CATF 34 %, GiveDirectly 20 %, Good Food Institute 7 %         |

## Overlevering til donasjonswidgeten

Quizen bruker samme vei som de eksisterende «Åpne fordeling»-knappene (`WidgetContext` med `prefilled`, `prefilledSum` og `prefilledRecurring`). Id-ene, hvilke organisasjoner som er aktive, og standardfordelingen hentes fra samme API-kall som widgeten bruker, ved å slå opp forkortelsene (AMF, MC, «GD MB» …), så de stemmer i alle miljøer. Organisasjonene heter det samme i quizen som i widgeten.

**Fra forslag til registrert gave.** Etter quizen er det widgetens egen, uendrede flyt som gjelder:

1. Widgeten åpnes med fordelingen som kronebeløp per organisasjon, beløpet og «Gi månedlig» eller «Gi én gang».
2. Giveren skriver navn og e-post (eller velger anonym). API-et (`registerPendingDonation`) slår opp e-posten: en registrert giver får gaven på sin eksisterende giver-id, ellers opprettes en ny giver. Fødselsnummer for skattefradrag fungerer som ellers.
3. Betalingsmåten avgjør resten: fast avtale med AvtaleGiro eller Vipps, eller engangsgave med bank eller Vipps. Alle får en KID med akkurat den fordelingen.

**«Smart fordeling» der forslaget er standardfordelingen.** Er fordelingen innen et formål akkurat lik widgetens standardfordeling (for eksempel 100 % GiveWell All Grants Fund innen global helse for effektivitetsjegeren, eller 100 % CATF innen klima), sendes formålet som «Smart fordeling». Da følger gaven Gi Effektivts standardfordeling også når den endres senere, slik den gjør når giveren velger «Smart fordeling» i widgeten. Andre fordelinger låses til organisasjonene i forslaget. Lenken «Kopier lenke til fordelingen» bruker samme regel (`?distribution=1:77,3:23`).

**Testet hele veien** (lokalt API med syntetiske data, Playwright, 14. desember):

| Vei                                                                    | Resultat                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hjertesak mødre og nyfødte, litt dyr, 500 kr i måneden, ny giver       | Widgeten viste 144/126/180/50 kr. Ny giver opprettet, KID med AMF 28,8 %, MC 25,2 %, GD MB 36 %, THL 10 % (forslag 29/25/36/10; avrundet til hele kroner). AvtaleGiro-avtale på 500 kr laget, overgangen til Mastercard stubbet. |
| Effektivitetsjeger, klima viktig, 1 000 kr én gang, eksisterende giver | Gaven knyttet til den eksisterende giver-id-en. KID med AGF 77 % og CATF 23 %, begge som «Smart fordeling». Betalingsintensjon 1 000 kr, KID vist til giveren.                                                                   |

Ikke testet: Vipps (krever Vipps-nøkler) og selve betalingen.

**Feil funnet i widgeten underveis:** Når en fordeling over _flere_ formål åpnet widgeten med et beløp, havnet hele beløpet i widgetens egen «Smart fordeling», mens organisasjonene sto på 0 kr. Giveren ville altså gitt til en annen fordeling enn den hen valgte. Rettet lokalt i `Widget/components/hooks.ts`, med en ny hjelpefunksjon `splitPrefilledSum` i `donationCalculations.ts` (tre nye tester). Beløpet deles nå mellom formålene etter andelene. Fordelinger med ett formål går som før. Feilen gjelder også eksisterende fordelingsknapper fra Sanity som spenner over flere formål, og bør vurderes som en egen, liten PR uansett hva som skjer med quizen.

**Gjenstår (krever endring i widgeten):** Ved flere formål viser widgeten øverst en «Smart fordeling»-boks med 0 kr og egne beløpsknapper, mens giverens beløp står fordelt lenger ned. Det kan få folk til å tro at beløpet forsvant. Se «Valg ledelsen og tech bør ta».

## Måling

Prototypen sender anonyme Plausible-hendelser: `GiverReiseStep` (steg-id, én gang per steg, så frem og tilbake ikke teller dobbelt), `GiverReiseCompleted` og `GiverReiseOpenWidget` (justert ja/nei, fast/engangs, beløp, effektivitetsjeger ja/nei, hjertesak ja/nei). Ingen verdisvar sendes.

**Måltall:** gjennomføringsgrad per steg, konvertering til donasjon, snittgave, andel til topporganisasjoner, andel faste avtaler, retensjon etter 12 måneder. **Sikkerhetsmål:** stopp og refusjoner innen 30 dager, frafall på fortellingsstegene.

**Forslag til A/B-tester, én om gangen:**

| Test              | Varianter                                              |
| ----------------- | ------------------------------------------------------ |
| Hjertesak         | Med steg 5 · uten (samme oppsett som Caviola & Greene) |
| Åpning            | Amina først · tall først · Amina + «familien hennes»   |
| Effektforskjeller | Uten steg 4 · med steg 4                               |
| Resultat          | Ferdig forslag · tomme glidebrytere · fast 50/50-pakke |
| Fast trekk        | Start nå · start neste måned («gi mer i morgen»)       |

Å påvise en økning i konvertering fra 10 % til 12 % krever rundt 3 800 brukere per variant (80 % styrke, 5 % nivå). Retensjonsmålingen bør startes tidlig, siden den tar et år.

## Etikk og personvern

- **Ingen svar lagres.** Alt skjer i nettleseren. Verdisvar kan si noe om livssyn eller politisk syn (særlige kategorier i GDPR), så de bør aldri kobles til en giver uten eget samtykke.
- **Verdighet:** Ingen lidelsesbilder i prototypen. Amina er et tenkt eksempel, og det står i første setning («Tenk deg …»). Moren er den som handler i historien. Fotoet i svaret er et positivt bilde av en gutt og en kvinne fra Malaria Consortiums arbeid i Nigeria, som siden allerede bruker på gavekortet «Beskytt et barn mot malaria». Det er valgt fordi det er en gutt: ingen skal tro at det er Amina.
- **Ærlighet om usikkerhet:** Effekttallene rundes ned og merkes som anslag. Kostnad per liv omtales som et gjennomsnitt. Dyr og klima har ikke effekttall per krone, fordi anslagene der er langt mer usikre.

## Før dette kan gå live

1. **Faglig gjennomgang av alle tall og påstander** i `content.ts` (kostnad per liv, 80 milliarder dyr, organisasjonsbeskrivelser). Kildene står ved hvert steg. Merk særlig:
   - Prisspørsmålet forutsetter at Malaria Consortiums kostnad per barn er under 100 kr (i dag rundt 67–80 kr). Stiger den over, må svaralternativene endres.
   - GiveDirectly Moms and Babies bruker GiveDirectlys kostnadstall for «≈ N dollar rett til familiene».
   - Standardfordelingen effektivitetsjegeren ser, ligger i koden (`STANDARD_SPLIT`). Overleveringen til widgeten bruker API-ets standardandeler, men visningen bør også leses derfra.
   - Fotoet hentes fra Sanity-datasettet `dev` (finnes ikke i produksjonsdatasettet). Kreditering må sjekkes, og bildet bør bli et bildefelt i Sanity-blokken.
2. **Gjør quizen til en Sanity-blokk** (`giver_reise`), så redaktører kan endre tekster og plassere den på en vanlig side. Menypunktet legges inn i Sanity, og koden som legger det inn nå (`addGiverReiseNavItem` i `Navbar.tsx`), fjernes.
3. **Egne sider for dyr og klima:** The Humane League, GFI og CATF lenker nå til topplista.
4. **Widget-rettelsen** som egen PR.
5. **Cypress-test** av hele reisen, i samme stil som de andre testene for nettsiden. Playwright-skriptet som ble brukt under utviklingen (quiz → widget → registrert gave), kan gjøres om.
6. **Svensk og dansk:** Organisasjonene og formålene er norske foreløpig; for andre land trengs egne tekster og organisasjonslister.

## Valg ledelsen og tech bør ta

- **Hvor stor skal hjertesaken være?** 40 % av helsedelen (`HEART_SHARE` i `model.ts`) er et skjønn. Giving Multiplier lot folk velge splitten selv, og de fleste valgte rundt halvparten.
- **Egen favoritt utenfor topplista?** Den sterkeste evidensen (Giving Multiplier) gjelder en splitt der giveren selv velger én favorittorganisasjon _hvor som helst_, og får den effektive delen matchet. Prototypen holder seg til topplista. Å åpne for favoritter er et strategisk valg.
- **Widgeten når den åpnes fra quizen:** skjule «Smart fordeling»-boksen øverst og vise en oppsummering («Din fordeling: 500 kr/mnd til 3 organisasjoner»). Det er en endring i en delt komponent, så den hører hjemme i en egen PR.
- **Hvor tung skal fortellingen være?** Mer nærhet kan øke engasjementet, men også gi frafall og unngåelse (DellaVigna mfl. 2012). Fotoet viser glade ansikter: triste ansikter kan gi mer (Small & Verrochi 2009), men mottakerne selv foretrekker positive, verdige bilder (Radi-Aid 2018). Prototypen velger verdighet.
- **Plassering:** egen side under «Hvordan gi» (som nå), eller som blokk på «Gi en donasjon».
- **Matching:** en enkel matching av den effektive delen ga ytterligere 55 % i Caviola & Greene (2023), men krever en matchingpott.

## Endringer 14. desember

- **Funnet på forhåndsvisningen:** Produksjons-API-et tar i dag bare imot gaver til global helse (AMF, Malaria Consortium, Helen Keller, New Incentives, GiveDirectly og GiveWell-fondene). Dyrevelferd og klima finnes ikke der, og CATF og GiveDirectly Moms and Babies er inaktive. Testdataene viste noe annet. Quizen hopper nå over spørsmålene om dyr og klima når widgeten ikke har organisasjoner der, og hjertesaken «Mødre og nyfødte» vises ikke. Skal quizen ha med dyr og klima, må de organisasjonene inn i widgeten først.

- «Forskjell»-steget sier ikke lenger «100 ganger», siden ingen kan si det sikkert. Steget spør i stedet hva som betyr mest for hvor mye godt en gave gjør (lav administrasjon, stor og kjent, eller tiltaket). Svaret forklarer at folk undervurderer forskjellene, at ekspertene mener de er langt større, og at nøyaktig hvor store de er, er usikkert (Caviola mfl. 2014 og 2020).
- Videoplassen i Amina-steget er fjernet. Historien er ren tekst, og svaret på prisspørsmålet viser et foto fra Malaria Consortiums arbeid som nettsiden allerede bruker.
- Quizen foreslår bare organisasjoner widgeten tar imot gaver til, og sender standardfordelinger som «Smart fordeling» (se «Overlevering til donasjonswidgeten»). Hele veien fra quiz til registrert gave er testet for fast avtale (ny giver) og engangsgave (eksisterende giver).

## Gjennomgang og endringer (desember 2026)

En uavhengig gjennomgang (agent, testet i nettleser og på alle svarkombinasjoner) fant blant annet at «nei» til klima og dyr ikke ble respektert, at et tømt beløpsfelt sendte 5 kr til widgeten, at Amina-prikken motsa historien, og at startknappen lå under bretten. Endret etter vurdering:

- Beregningen: hard null for dyr og klima, høyst fire organisasjoner, minst 10 %, ingen tilfeldige poeng, forklaringen bygd fra de største postene.
- Innholdet: hjertesak- og effektivitetsjeger-steget; dødstallsgjettingen er erstattet av prisspørsmålet i Amina-steget; «eller mer» og «like sikkert» er fjernet; påstander uten kilde er rettet (AMF «følger opp hvert nett», GiveDirectly «85 %», «de fleste tror …»); 3 000 dollar er rundet til 30 000 kr.
- Siden: introen ligger i sideheaderen, og startknappen er synlig uten å scrolle (1440, 1280 og 390 piksler bredt); reisen står på linje med headeren; den flytende «Gi.»-knappen er skjult på siden; bare fortellingen har mørk bakgrunn.
- Brukbarhet: gi-knappen er alltid aktiv og viser hva som mangler; tomt beløpsfelt faller tilbake på valgt beløp; justeringer beholdes når man går tilbake; fokus forsvinner ikke lenger med tastatur; lys fokusring i det mørke panelet; tydelige farger i stolpediagrammet.

## Dele med teamet

**Anbefaling: en forhåndsvisning på Vercel.** Når en branch pushes til `stiftelsen-effekt/effekt-platform`, bygger Vercel automatisk en egen kopi av nettsiden med en lenke ingen vil gjette. Den kan deles i Slack.

- Det er hele nettsiden med ekte innhold og den ekte widgeten, ikke en etterligning. Teamet tester altså på samme måte som lokalt.
- Lenken virker uten innlogging (sjekket på en annen forhåndsvisning 14. desember), og siden er merket `noindex`.
- Ingenting havner i produksjon: det trengs verken PR, gjennomgang eller merge, og ingen GitHub Actions kjører på en vanlig branch-push.
- Vercel bygger forhåndsvisninger av commits pushet rett til stiftelsen-effekt (sjekket på PR #1180, 1. desember).

**Viktig:** Forhåndsvisningene av nettsiden snakker med _produksjons_-API-et (`data.gieffektivt.no`). Quizen leser da de ekte organisasjonene og tallene, men widgeten er også ekte. Den som går forbi valget av betalingsmåte, registrerer en ekte gave (giver, KID, e-post). Be testerne stoppe ved betalingsmåten, med mindre de faktisk vil gi.

**Slik gjøres det** (først når push er godkjent):

```sh
cd ~/kode/gieffektivt/effekt-backend-giverreise
git push origin feature/giverreise        # bare en branch, ingen PR
# Etter 5–10 minutter: https://main-site-git-feature-giverreise-effective-altruism-norway.vercel.app/giverreisen
# Den eksakte lenken står også under «Deployments» i GitHub (Preview – main-site).
# Når testingen er ferdig: git push origin --delete feature/giverreise
```

Repoet er offentlig, så koden og disse notatene (FORSLAG.md, FORSKNING.md) blir synlige for alle. De inneholder ingen persondata.

**Alternativer som ble vurdert:**

| Alternativ                               | Hvorfor ikke                                                                                                                            |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Sende en HTML-fil                        | Siden trenger Next.js, Sanity og API-et. En enkelt fil ville mangle widgeten, eller måtte skrives om til en etterligning.               |
| Skjult side i produksjon (som `/ticker`) | Krever gjennomgang og merge til `main`, altså at koden går i produksjon før den er besluttet. `/ticker` ligger dessuten i adminpanelet. |
| Tunnel fra egen PC (ngrok o.l.)          | Virker bare mens PC-en står på, og åpner det lokale testmiljøet mot internett.                                                          |
| Side i Claude                            | Kan ikke kjøre den ekte widgeten.                                                                                                       |

## Slik tester du lokalt

Koden ligger i en egen worktree, `~/kode/gieffektivt/effekt-backend-giverreise`, på branchen `feature/giverreise` (laget fra `local/giverreise`). Den er ikke pushet.

```sh
# 1. Testmiljøet (API med syntetiske data på :5050) må kjøre. Sjekk med:
docker ps | grep effekt-dev-api
#    Hvis ikke: (fra effekt-backend-mappen) DEV_DB_PORT=3308 corepack pnpm dev:env:up

# 2. Start nettsiden fra worktreen
cd ~/kode/gieffektivt/effekt-backend-giverreise/apps/web
corepack pnpm dev

# 3. Åpne http://localhost:3000/giverreisen
#    eller velg «Hvordan gi» → «Finn din fordeling» i menyen.
```

Nettsiden henter innhold fra Sanity-datasettet `dev` (bare lesing) og donasjonsdata fra det lokale API-et. Lokalt kan widgeten brukes helt til registrert gave; betaling skjer ikke, siden testmiljøet ikke har Vipps- eller bankoppsett.

Tester: `corepack pnpm exec vitest run components/main/blocks/GiverReise` (37 tester, blant dem alle svarkombinasjonene).

## Filer

| Fil                                                                           | Hva                                                       |
| ----------------------------------------------------------------------------- | --------------------------------------------------------- |
| `components/main/blocks/GiverReise/model.ts`                                  | Poeng → fordeling, avrunding, glidebrytere, widget-format |
| `components/main/blocks/GiverReise/content.ts`                                | Alle tekster, svar og poeng, og hvilke steg som vises     |
| `components/main/blocks/GiverReise/GiverReise.tsx`                            | Selve reisen                                              |
| `components/main/blocks/GiverReise/GiverReiseResult.tsx`                      | Resultatet, beløp og overlevering til widgeten            |
| `components/main/blocks/GiverReise/data.ts`                                   | Henter effekttall og hva widgeten tar imot fra API-et     |
| `components/main/blocks/GiverReise/model.test.ts`, `content.test.ts`          | Tester                                                    |
| `pages/GiverReisePage.tsx`, `pages/[state]/[[...slug]].page.tsx`              | Siden `/giverreisen`                                      |
| `components/shared/components/Navbar/Navbar.tsx`                              | Menypunktet (midlertidig, i kode)                         |
| `Widget/components/hooks.ts`, `Widget/utils/donationCalculations.ts` (+ test) | Rettelsen av beløp ved flere formål                       |
