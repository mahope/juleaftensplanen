# SPEC: Juleaftensplanen

Et værktøj til køkkenet juleaften. Brugeren vælger retter fra et indbygget katalog eller skriver egne retter og angiver, hvornår der skal spises. Værktøjet regner tidsplanen ud baglæns, så ovnen aldrig skal bruges ved to forskellige temperaturer på én gang, og fordeler opgaverne til de gæster, der er kommet. Alt kører i browseren ud fra indbyggede data og regler. Der bruges ingen AI og ingen netværkskald.

Acceptancetestene ligger i `tests/acceptance/`:

- `plan.test.ts` (Vitest) tester ren logik fra `src/tool/plan.ts`.
- `juleaften.spec.ts` (Playwright) tester den byggede side.

Hvert T0-kriterium har mindst én test med kriteriets id i navnet.

---

## 1. Logik-kontrakt (`src/tool/plan.ts`)

Alt nedenfor skal eksporteres fra `src/tool/plan.ts`. Data og hjælpefunktioner må gerne ligge i andre filer, så længe `plan.ts` eksporterer dem videre. Modulet må ikke importere React, DOM eller `localStorage`, for Vitest kører i miljøet `node`.

Tider regnes som **hele minutter fra midnat juleaften**: `18:30` er `1110`.

```ts
export interface Dish {
  id: string;              // unikt, fx 'and', 'flaeskesteg'
  name: string;            // dansk navn, fx 'And'
  prepMin: number;         // forberedelse, heltal >= 0
  cookMin: number;         // tilberedning, heltal >= 0
  restMin: number;         // hviletid efter tilberedning, heltal >= 0
  ovenTempC: number | null; // null = bruger ikke ovnen
  scalesWithPeople?: boolean; // T1-3: steg, hvor tiden afhænger af antal personer
  basePeople?: number;        // T1-3: antal personer, tiderne gælder for (standard 6)
}

export interface Guest { name: string; arrivalMin: number }

export type TaskKind = 'prep' | 'cook' | 'rest' | 'reheat' | 'hold'; // reheat og hold: se 1.3a

export interface Task {
  id: string;
  dishId: string;
  dishName: string;
  kind: TaskKind;
  startMin: number;
  endMin: number;          // eksklusiv: opgaven fylder [startMin, endMin)
  ovenTempC: number | null; // kun sat på 'cook'- og 'reheat'-opgaver for ovnretter, ellers null (se 1.3a om 'reheat')
  assignee: string | null;  // gæstens navn, eller null = værten
}

export interface Move {
  dishId: string;
  dishName: string;
  shiftMin: number;        // hvor mange minutter tilberedningen er flyttet tidligere (> 0)
  reason: string;          // fast tekstskabelon, nævner begge retter og temperaturer og fortæller, hvad der sker med retten bagefter (1.3a)
  doneMin: number;         // hvornår den flyttede ret er helt færdig (cookEnd + restMin)
  waitMin: number;         // eatAtMin - doneMin
  reheat: { startMin: number; endMin: number } | null; // genopvarmning i ovnen, se 1.3a
}

export interface Plan { tasks: Task[]; moves: Move[] }

export const DISHES: Dish[];
export const CHECKLIST: { id: string; text: string }[];
export function parseTime(hhmm: string): number;   // '18:30' -> 1110
export function formatTime(min: number): string;   // 1110 -> '18:30', altid to cifre
export function createCustomDish(input: {
  name: string; prepMin: number; cookMin: number; restMin?: number; ovenTempC: number | null;
}): Dish;
export function buildPlan(input: {
  dishes: Dish[]; eatAtMin: number; guests?: Guest[]; people?: number;
}): Plan;
```

### 1.1 Katalog (`DISHES`)

- Mindst 15 retter med unikke `id`.
- Skal indeholde disse id'er og navne:

| id | name | krav |
|---|---|---|
| `and` | And | ovnret, `cookMin >= 90`, `restMin <= 30` |
| `flaeskesteg` | Flæskesteg | ovnret, `cookMin >= 60`, `restMin <= 30`, anden temperatur end `and` |
| `brunede-kartofler` | Brunede kartofler | `ovenTempC === null` |
| `risalamande` | Risalamande | `ovenTempC === null` |

  Kravene til and og flæskesteg sikrer, at de to retter overlapper i ovnen, hvis begge lægges ideelt, så katalogets egne data giver en ovnkonflikt.
- Alle tal er heltal: `prepMin`, `cookMin` og `restMin` ligger fra 0 til 600, `cookMin + prepMin > 0`, og `ovenTempC` er `null` eller fra 50 til 300.
- Mindst 3 retter bruger ovnen, og mindst 3 gør ikke.
- Tiderne er vores egne standardtider (se `research.md`). Ingen tekst er kopieret fra kilderne.

### 1.2 Egen ret (`createCustomDish`)

- Navnet trimmes og må ikke være tomt eller over 80 tegn.
- Minuttal skal være heltal fra 0 til 600, og `restMin` er 0 som standard.
- `ovenTempC` er `null` eller et heltal fra 50 til 300.
- Ugyldigt input kaster en `Error` (fx `RangeError`).
- Det returnerede `id` er ikke tomt og findes ikke i `DISHES`.

### 1.3 Baglæns planlægning (`buildPlan`)

For hver ret i `dishes` beregnes først den **ideelle** placering:

```
cookEnd   = eatAtMin - restMin
cookStart = cookEnd - cookMin
prepStart = cookStart - prepMin
```

Opgaverne for en ret:

- `prep`: `[prepStart, cookStart)`, kun hvis `prepMin > 0`
- `cook`: `[cookStart, cookEnd)`, kun hvis `cookMin > 0`
- `rest`: `[cookEnd, cookEnd + restMin)`, kun hvis `restMin > 0`

Uden konflikt er retten derfor klar præcis til `eatAtMin`.

**Ovnen** er én ressource. `cook`-opgaver for ovnretter optager ovnen i `[cookStart, cookEnd)`. To ovnretter må gerne overlappe, hvis de har samme temperatur. De må ikke overlappe ved forskellig temperatur.

**Konfliktløsning (grådig, deterministisk):**

1. Sortér ovnretterne efter ideel `cookEnd`, senest først. Ved lighed kommer den korteste `cookMin` først og derefter rækkefølgen i `dishes`. En ret med længere hviletid har tidligere ideel `cookEnd` og flyttes derfor før en ret med kortere hviletid. Ved lighed bliver den korteste ret stående, så den flyttede ret venter mindst muligt (1.3a).
2. Placér dem én ad gangen. Hvis rettens interval overlapper en allerede placeret ovnret med en anden temperatur, sættes `cookEnd` til den tidligste `cookStart` blandt de overlappende retter, og `cookStart = cookEnd - cookMin`. Det gentages, til der ikke er flere konflikter.
3. `prep` flyttes med, så den stadig slutter ved `cookStart`. `rest` starter ved den nye `cookEnd`.
4. For hver flyttet ret tilføjes en `Move` med `shiftMin = ideel cookEnd - ny cookEnd` og en fast tekst, fx: `"{ret} er flyttet {n} min tidligere, fordi ovnen bruges til {anden ret} ved {temp} °C. {ret} skal bruge {temp2} °C."`. Teksten skal nævne begge retters navne og derefter fortælle, hvad der sker med retten indtil spisetid (1.3a).

Derfor gælder altid: `cookEnd <= eatAtMin - restMin` for hver ret, så ingen ret bliver klar for sent.

`tasks` returneres sorteret efter `startMin` og derefter `endMin`.

### 1.3a Ventetid og genopvarmning

En flyttet ret kan efter tidsplanen være færdig længe før spisetid. Værktøjet synliggør ventetiden og mulige ovnslots, ikke om maden er gennemvarm eller forsvarligt opbevaret.

```
doneMin = cookEnd + restMin      // planlagt afslutning af tilberedning og hvile
waitMin = eatAtMin - doneMin     // planlagt ventetid før spisning
```

Konstanter i `plan.ts`: `MAX_WAIT_MIN = 45`, `REHEAT_MIN = 15` og `SHARED_REHEAT_MIN_C = 150`. Det er planlægningsstandarder, ikke målte eller sikkerhedsmæssige grænser. `REHEAT_MIN` er plads, der afsættes i ovnen, og vises aldrig som den tid, genopvarmningen tager.

- **`waitMin <= MAX_WAIT_MIN`:** ingen ekstra trin; `Move.reason` viser den beregnede afslutning og ventetid og siger, at maden skal holdes ordentligt varm.
- **`waitMin > MAX_WAIT_MIN`:** et passivt `hold`-trin viser ventetiden, og et muligt `reheat`-slot findes, hvis ovnen er fri:
  - `reheat` varer `min(REHEAT_MIN, cookMin)` minutter og optager ovnen på linje med `cook`. Er rettens temperatur mindst `SHARED_REHEAT_MIN_C`, kan pladsen deles med en ret ved samme temperatur. Er den lavere, skal ovnen være tom, så der kan varmes ved høj varme, og `ovenTempC` er `null`.
  - Det lægges så sent som muligt: slutter senest `eatAtMin`, starter ikke før `doneMin` og slutter ikke mere end `MAX_WAIT_MIN` før `eatAtMin`.
  - Ovnen må ikke bruges ved en anden temperatur samtidig, hverken af `cook` eller `reheat`. Samme temperatur må gerne overlappe.
  - Flere flyttede retter behandles i den rækkefølge, de blev flyttet, og hver tager den seneste ledige plads.
  - `hold` varer fra `doneMin` til genopvarmningsslottets start, eller til spisetid hvis der ikke findes et slot. Et manglende slot er en uløst konflikt: forklaringen advarer, og rådet øverst og ved trinnet siger, hvad man kan gøre: vælge retter ved samme temperatur, tage en ret af menuen eller lave retten dagen før og køle den hurtigt ned. `hold` er ikke en anvisning om at lade mad stå eller holde den varm under folie.
  - Trinnet hedder "Varm retten helt igennem ved høj varme, til den er rygende varm". Hverken trinnet eller forklaringen nævner et minuttal eller en temperatur for genopvarmningen. Trinnet siger, at tidsrummet er plads i ovnen og ikke den tid, det tager.
- Enhver ret med `waitMin > MAX_WAIT_MIN` giver advarslen "Lang ventetid" øverst, også når der er plads i ovnen. Mangler pladsen, vises desuden "Ovnkonflikt". Er der plads i ovnen, siger rådet også, at en hel steg eller fugl, der er kølet ned, ikke kan nå at blive varm igen. Rådet står også ved selve trinnet, i køkkenvisningen, på print og i kalenderfilens beskrivelse.
- Ventetid over tærsklen fremgår som et `reheat`- eller `hold`-trin. Ovnen bruges aldrig ved to temperaturer samtidig.
- `hold` er passivt og har ingen ansvarlig, som `rest`. `reheat` er ovnarbejde og fordeles efter 1.4 som `cook`. `hold` og `reheat` kommer i kalenderfilen (T1-2) med rådet som beskrivelse; `rest` gør ikke.
- Dansk, engelsk og print tydeliggør at tidsplanen er vejledende, at brugeren skal kontrollere faktisk temperatur og enten holde maden varm eller køle den ned, og henviser til [Fødevarestyrelsens råd for private hjem](https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/fem-raad-til-god-koekkenhygiejne).

**Valg og begrundelse.** Ved lighed (and og flæskesteg hviler begge 20 min) bliver den korteste ret stående i ovnen. Den samlede ovntid er den samme, men den flyttede ret venter mindre. I fundet fra 14/12 flyttes anden (planlagt færdig 16:30, venter 90 min) i stedet for flæskestegen (15:30, venter 150 min). Algoritmen måler ikke madens temperatur eller vurderer hvilken ret, der kan tåle ventetiden. Manglende ovntid er ikke løst ved at tilføje et passivt ventetrin.

### 1.4 Fordeling til gæster

- Værten (`assignee: null`) er der hele dagen.
- `rest`- og `hold`-opgaver er passive og har altid `assignee: null`.
- `prep`-, `cook`- og `reheat`-opgaver gennemgås i rækkefølgen fra `tasks`. Kandidater er værten og de gæster, hvor `arrivalMin <= task.startMin`. Opgaven går til den kandidat, der har færrest opgaver indtil nu. Ved lighed vinder værten og derefter gæsterne i den rækkefølge, de er tilføjet.
- En gæst får **aldrig** en opgave, der starter før gæstens ankomst.

### 1.5 Tjekliste (`CHECKLIST`)

Mindst 8 punkter med unikke id'er. Mindst disse skal være med:

| id | tekst skal matche |
|---|---|
| `mandel` | `/mandel/i` |
| `is` | `/\bis\b/i` (is til risalamanden) |
| `batterier` | `/batteri/i` |
| `affaldssaekke` | `/affaldss/i` |

---

## 2. UI-kontrakt (til Playwright)

Standardsproget er dansk. Etiketterne nedenfor er de danske. Engelsk følger sprogskiftet i rammen. Ved første besøg er ingen retter valgt, der er ingen gæster, og spisetiden er 18:00. Hver etiket nedenfor findes kun én gang på siden, også når T1-visningerne er slået til. Minutfelterne accepterer 0.

| Område | Kontrakt |
|---|---|
| Katalog | En container `data-testid="katalog"`, hvor hver ret er et element `data-testid="katalog-ret"`. Det indeholder en checkbox, hvis tilgængelige navn er **præcis** rettens navn (fx `And`), og en synlig tekst med tider i minutter (`min`) og enten temperaturen (`180 °C`) eller teksten `Ingen ovn`. |
| Spisetid | `<input type="time">` med label `Spisetid`. Standard er `18:00`. |
| Egen ret | En container `data-testid="egen-ret"` med felterne `Navn på retten` (tekst), `Forberedelse (minutter)`, `Tilberedning (minutter)` og `Hviletid (minutter)` (tal), checkboxen `Bruger ovnen`, feltet `Ovntemperatur (°C)` (tal, kun aktivt når ovnen bruges) og knappen `Tilføj ret`. En tilføjet ret kommer med i menuen med det samme. |
| Gæster | En container `data-testid="gaester"` med `Gæstens navn` (tekst), `Ankomst` (`type="time"`) og knappen `Tilføj gæst`. De tilføjede gæster står som tekst i containeren. |
| Tidsplan | En container `data-testid="tidsplan"`. Hver opgave er ét element `data-testid="opgave"` med attributterne `data-dish` (rettens navn), `data-kind` (`prep`/`cook`/`rest`/`reheat`/`hold`), `data-start` og `data-end` (`HH:MM`), `data-temp` (temperatur som tal for ovn-`cook` og `reheat`, ellers tom) og `data-assignee` (gæstens navn, eller tom for værten). Den synlige tekst indeholder starttidspunktet `HH:MM` og rettens navn. Kun tidsplanen bruger `data-testid="opgave"`. |
| Flytninger | Hvis der er flyttet noget, en liste `data-testid="flytninger"` med ét `data-testid="flytning"` pr. `Move`, som viser `reason`. |
| Tjekliste | En container `data-testid="tjekliste"` med én checkbox pr. punkt. Checkboxens navn er punktets tekst. |

**Lagring:** hele tilstanden (valgte retter, egne retter, spisetid, gæster, afkrydsninger og antal personer) gemmes i `localStorage` under én nøgle, fx `juleaftensplanen:v1`. Der gemmes først, når brugeren ændrer noget. Er data ødelagt, startes forfra uden fejl.

**Sikkerhed:** brugertekst (retnavne og gæstenavne) renderes kun som React-tekst og aldrig med `dangerouslySetInnerHTML`. Der hentes intet efter første indlæsning: ingen `fetch`, ingen lazy-chunks, ingen eksterne fonte eller billeder.

---

## 3. Kriterier (Given/When/Then)

### T0-1: Katalog med mindst 15 danske juleretter
- **Given** siden er åbnet for første gang
- **When** brugeren ser kataloget
- **Then** er der mindst 15 retter, blandt dem And, Flæskesteg, Brunede kartofler og Risalamande
- **And** hver ret viser sine tider i minutter og enten ovntemperaturen eller `Ingen ovn`
- **And** når en ret krydses af, kommer dens opgaver med i tidsplanen

### T0-2: Egen ret
- **Given** formularen `Egen ret`
- **When** brugeren skriver navnet "Testgås", forberedelse 10, tilberedning 60, hviletid 0, krydser `Bruger ovnen` af med 180 °C og trykker `Tilføj ret`
- **Then** står "Testgås" i tidsplanen med `prep` 16:50–17:00 og `cook` 17:00–18:00 ved spisetid 18:00, og `cook` har `data-temp="180"`
- **And** ugyldigt input (tomt navn, negative minutter, temperatur uden for 50–300) afvises
- **And** et navn med HTML vises som ren tekst

### T0-3: Baglæns tidsplan
- **Given** en ret med forberedelse 15, tilberedning 90, hviletid 20 og 180 °C
- **When** spisetiden er 18:30
- **Then** er `prep` 16:25–16:40, `cook` 16:40–18:10 og `rest` 18:10–18:30
- **And** for hver katalogret alene slutter dens sidste opgave præcis ved spisetiden

### T0-4: Ingen dobbeltbooket ovn
- **Given** Ret A (200 °C, tilberedning 60, hviletid 0) og Ret B (160 °C, tilberedning 120, hviletid 30)
- **When** spisetiden er 18:00
- **Then** bliver Ret A i ovnen 17:00–18:00, og Ret B flyttes til 15:00–17:00 (30 min tidligere)
- **And** flytningen forklares med en tekst, der nævner Ret B og Ret A
- **And** generelt overlapper ingen to `cook`-opgaver i ovnen ved forskellig temperatur, og ingen ret bliver klar efter spisetid
- **And** to retter ved samme temperatur må overlappe uden at blive flyttet
- **And** den flyttede Ret B venter kun 30 min og får derfor hverken `hold` eller `reheat` (se T0-8)

### T0-8: Flyttede retter får synlig ventetid og muligt ovnslot
Tilføjet 16/12-2026 efter fundet 14/12: med and, flæskesteg, brunede kartofler og risalamande kl. 18:00 blev flæskestegen færdig 15:30 og stod kold i 2,5 time. Reglen står i 1.3a. Testene ligger i `tests/unit/genopvarmning.test.ts` og `tests/e2e/genopvarmning.spec.ts`.
- **Given** and, flæskesteg, brunede kartofler og risalamande, og spisetiden er 18:00
- **When** planen laves
- **Then** bliver flæskestegen i ovnen 16:10–17:40 og hviler til 18:00, mens anden flyttes til 12:40–16:10 og hviler til 16:30
- **And** anden har ventetid 16:30–17:45 (`hold`) og plads i ovnen 17:45–18:00 (`reheat`)
- **And** forklaringen nævner planlagt afslutning 16:30, 1 time og 30 min før spisetid, og pladsen i ovnen. Trinnet siger, at retten skal varmes helt igennem, og at tidsrummet ikke er den tid, det tager (dansk og engelsk)
- **And** ventetid over 45 min er synlig med et `reheat`- eller `hold`-trin, og ovnen er aldrig booket til to temperaturer samtidig, heller ikke af `reheat`
- **And** er ovnen optaget helt frem til spisning, vises ventetid samt en tydelig advarsel om manglende slot, også på print. Med and, flæskesteg, kalkun og flødekartofler kl. 18 skal kalkunens 340 minutters ventetid markeres som uløst konflikt

### T0-5: Gæster med ankomsttid
- **Given** en gæst "Mormor", der kommer 15:00, og en gæst "Onkel", der kommer 19:00, og en spisetid kl. 18:00
- **When** planen laves
- **Then** får Mormor mindst én opgave, og Onkel får ingen
- **And** ingen gæst får en opgave, der starter før gæstens ankomst
- **And** en gæst, der kommer præcis ved en opgaves start, kan få den

### T0-6: Tjekliste
- **Given** tjeklisten
- **When** brugeren ser den
- **Then** indeholder den mindst hel mandel, is til risalamande, batterier og affaldssække
- **And** hvert punkt kan krydses af og fjernes igen

### T0-7: Lokal lagring
- **Given** brugeren har valgt retter, tilføjet en egen ret og en gæst, ændret spisetiden og krydset et punkt af
- **When** siden genindlæses
- **Then** er alt det samme som før genindlæsningen
- **And** der er ingen cookies

### T1-1: Køkkenvisning (flag `kitchenView`)
- **Given** en tidsplan og det aktuelle klokkeslæt (juleaften)
- **When** brugeren åbner `Køkkenvisning`
- **Then** vises opgaven "Nu" og opgaven "Næste" med stor tekst (mindst 2rem), sorteret efter tid, og visningen opdateres hvert minut
- **And** før første opgave vises "Næste" alene, og efter spisetid vises "Velbekomme"

### T1-2: Print og .ics (flag `printExport`)
- **Given** en tidsplan
- **When** brugeren trykker `Print`
- **Then** viser print-CSS'en kun tidsplanen på A4 (`@page { size: A4 }`) uden ramme og formularer
- **When** brugeren trykker `Hent .ics`
- **Then** hentes en fil `juleaften.ics` (genereret lokalt som en Blob), med én `VEVENT` pr. `prep`-, `cook`-, `hold`- og `reheat`-opgave den 24. december i år, med `DTSTART` og `DTEND` i lokal tid og `SUMMARY` med rettens navn. Har trinnet et råd (fugl, ventetid, genopvarmning, risalamande), står det i `DESCRIPTION`. Tekst escapes efter RFC 5545 (`,`, `;`, `\` og linjeskift).

### T1-3: Antal personer (flag `scaling`)
- **Given** Flæskesteg med `cookMin` 90 for `basePeople` 6 og `scalesWithPeople: true`
- **When** antal personer sættes til 12
- **Then** bliver tilberedningen `Math.round(90 * Math.sqrt(12 / 6)) = 127` minutter, og planen regnes igen baglæns
- **And** viste mængder (fx kg kød) ganges med `people / basePeople`
- **And** en hel fugl (`wholeBird`: and og kalkun) regnes som én fugl til hver `basePeople` personer (`birdsFor`): 1-6 personer giver 1, 7 og 12 giver 2, 20 giver 4. Hver fugl er højst grundvægten
- **And** tiden for hele fugle er aldrig under `cookMin` og vokser ellers som `cookMin * sqrt(people / basePeople)`. Teksten siger, at tiden er et skøn for én ovn med alle fuglene i, hvad én fugl er sat til, og hvad man gør, hvis de ikke kan ligge ved siden af hinanden
- **And** ved hver fugl står, at den altid skal tjekkes: mindst 75 °C i den tykkeste del af låret og ikke rødt kød inde ved lårbenet. Kilder og regnestykker står i `research.md`
- **And** flæskestegens vægt, medisterpølsens og risengrødens råd står ved trinnet
- **And** retter uden `scalesWithPeople` får uændrede tider

### T2-1: Påmindelser (flag `notifications`)
- **Given** brugeren har slået påmindelser til, og browseren har givet tilladelse
- **When** en `prep`- eller `cook`-opgave skal starte
- **Then** vises en browsernotifikation med opgavens tekst (kun lokale `Notification`, ingen push-server)
- **And** hvis tilladelsen afvises, vises en stille besked, og intet andet sker

---

## 4. Feature-flags

I `src/tool/flags.ts`:

```ts
export const FLAGS = {
  kitchenView: true,    // T1-1
  printExport: true,    // T1-2
  scaling: true,        // T1-3
  notifications: false, // T2-1
} as const;
```

Et flag, der er `false`, skjuler hele funktionen i UI'et. T0-funktioner har ingen flag og er altid tændt. Acceptancetestene rører ikke T1/T2.

## 5. Forbud (gælder alt)

- Ingen netværkskald efter første indlæsning og ingen eksterne ressourcer.
- Ingen konti, ingen login, ingen cookies og ingen analytics.
- Ingen AI og ingen genereret tekst. Alle tekster kommer fra indbyggede data og faste skabeloner.
- Brugerindhold vises kun som tekst og aldrig som HTML.

## 6. Ikke-mål

- Indkøbsliste med priser
- Deling mellem flere enheder
