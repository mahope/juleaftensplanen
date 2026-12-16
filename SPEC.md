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
  ovenTempC: number | null; // kun sat på 'cook'- og 'reheat'-opgaver for ovnretter, ellers null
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

En flyttet ret er færdig længe før spisetid. En plan, hvor den bare står og køler af, kan ikke serveres efter. For hver flyttet ret beregnes:

```
doneMin = cookEnd + restMin      // retten er helt færdig
waitMin = eatAtMin - doneMin     // så længe står den færdig, før der skal spises
```

Konstanter i `plan.ts`: `MAX_WAIT_MIN = 45` og `REHEAT_MIN = 15`.

- **`waitMin <= MAX_WAIT_MIN`:** ingen ekstra trin. Retten hviler og holdes varm under folie. `Move.reason` slutter med: `"{ret} er færdig kl. {doneMin} og holdes varm under folie til kl. {eatAtMin}."`
- **`waitMin > MAX_WAIT_MIN`:** retten holdes varm under folie som et passivt `hold`-trin fra `doneMin`, og den får en genopvarmning, hvis ovnen er fri:
  - `reheat` varer `min(REHEAT_MIN, cookMin)` minutter ved rettens egen temperatur og optager ovnen på linje med `cook`.
  - Den lægges så sent som muligt: den slutter senest `eatAtMin`, starter ikke før `doneMin` og slutter ikke mere end `MAX_WAIT_MIN` før `eatAtMin` (en genopvarmning flere timer før servering hjælper ikke).
  - Ovnen må ikke bruges ved en anden temperatur samtidig, hverken af en `cook` eller af en anden `reheat`. Samme temperatur må gerne overlappe.
  - Flere flyttede retter behandles i den rækkefølge, de blev flyttet, og hver tager den seneste ledige plads.
  - `hold` varer fra `doneMin` til genopvarmningens start. Findes der ingen ledig plads, får retten ingen `reheat` (`Move.reheat` er `null`), og `hold` varer til `eatAtMin`. Teksten siger det ærligt: `"... Ovnen er optaget, så den kan ikke varmes op igen før spisning."`
  - Med genopvarmning slutter `Move.reason` med: `"{ret} er færdig kl. {doneMin} og holdes varm under folie. Den får {n} min ved {temp} °C fra {start}, så den er varm kl. {eatAtMin}."`
- Dermed gælder altid: ingen ret står mere end `MAX_WAIT_MIN` færdig før spisetid uden et `reheat`- eller `hold`-trin, og ovnen bruges aldrig ved to temperaturer samtidig (heller ikke af `reheat`).
- `hold` er passivt og har ingen ansvarlig, som `rest`. `reheat` er ovnarbejde og fordeles efter 1.4 som `cook`. Hverken `rest` eller `hold` kommer i kalenderfilen (T1-2); `reheat` gør.

**Valg og begrundelse.** Tre løsninger blev vejet:

1. *Genopvarm den flyttede ret lige før servering.* Valgt som grundløsning, fordi den er den eneste, der gør retten varm ved spisetid i alle tilfælde, også når ovnen er fuld af andre retter ved andre temperaturer, og fordi den følger den eksisterende regel om, at ovnen aldrig bruges ved to temperaturer samtidig: genopvarmningen skal selv finde en ledig plads.
2. *Flyt hellere den ret, der tåler at vente.* Valgt som tilføjelse, men kun som den regel, der kan afgøres ud fra data. Retten med længst hviletid flyttes allerede først (den har tidligst ideel `cookEnd`). Ved lighed (and og flæskesteg hviler begge 20 min) bliver nu den korteste ret stående i ovnen. Den samlede ovntid er den samme, men den flyttede ret venter mindre: i fundet fra 14/12 flyttes anden (færdig 16:30, venter 90 min) i stedet for flæskestegen (færdig 15:30, venter 150 min), og flæskestegen med den sprøde svær skal ikke vente under folie. Værktøjet kender ikke rettens egenskaber, så der er ikke et felt for, hvad en ret tåler.
3. *Begræns ventetiden.* Grænsen `MAX_WAIT_MIN` udløser punkt 1. En ret må vente op til 45 min uden eget trin (en almindelig hviletid er 20 til 30 min). Længere ventetid giver et tydeligt `hold`-trin i planen, en genopvarmning og en tekst med klokkeslæt. Kan retten ikke genopvarmes, står ventetiden i planen og i teksten, så brugeren selv kan vurdere den.

Tallene 45 og 15 min er vores egne standardværdier, ikke målt. Værktøjet vurderer ikke fødevaresikkerhed eller kvalitet ved lange ventetider, kun at de er synlige i planen.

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

### T0-8: Flyttede retter er varme ved spisetid
Tilføjet 16/12-2026 efter fundet 14/12: med and, flæskesteg, brunede kartofler og risalamande kl. 18:00 blev flæskestegen færdig 15:30 og stod kold i 2,5 time. Reglen står i 1.3a. Testene ligger i `tests/unit/genopvarmning.test.ts` og `tests/e2e/genopvarmning.spec.ts`.
- **Given** and, flæskesteg, brunede kartofler og risalamande, og spisetiden er 18:00
- **When** planen laves
- **Then** bliver flæskestegen i ovnen 16:10–17:40 og hviler til 18:00, mens anden flyttes til 13:40–16:10 og hviler til 16:30
- **And** anden holdes varm under folie 16:30–17:45 (`hold`) og får 15 min ved 160 °C 17:45–18:00 (`reheat`)
- **And** forklaringen nævner, at anden er færdig 16:30, holdes varm under folie og får 15 min ved 160 °C fra 17:45, så den er varm kl. 18:00 (dansk og engelsk)
- **And** ingen ret står mere end 45 min færdig før spisetid uden et `reheat`- eller `hold`-trin, og ovnen er aldrig booket til to temperaturer samtidig, heller ikke af `reheat`
- **And** er ovnen optaget helt frem til spisning, får retten kun `hold` til spisetid, og forklaringen siger, at den ikke kan genopvarmes i ovnen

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
- **Then** hentes en fil `juleaften.ics` (genereret lokalt som en Blob), med én `VEVENT` pr. `prep`-, `cook`- og `reheat`-opgave den 24. december i år, med `DTSTART` og `DTEND` i lokal tid og `SUMMARY` med rettens navn. Tekst escapes efter RFC 5545 (`,`, `;`, `\` og linjeskift).

### T1-3: Antal personer (flag `scaling`)
- **Given** Flæskesteg med `cookMin` 90 for `basePeople` 6 og `scalesWithPeople: true`
- **When** antal personer sættes til 12
- **Then** bliver tilberedningen `Math.round(90 * Math.sqrt(12 / 6)) = 127` minutter, og planen regnes igen baglæns
- **And** viste mængder (fx kg kød) ganges med `people / basePeople`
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
