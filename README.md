# Juleaftensplanen

Tidsplan for køkkenet juleaften. Vælg retter fra et indbygget katalog (eller skriv dine egne), sig hvornår I vil spise, og værktøjet regner baglæns, så alt er klar samtidig, og ovnen aldrig er booket til to forskellige temperaturer på én gang. Gæster med ankomsttid får fordelt opgaver, kun hvis de er kommet. Alt kører i browseren ud fra indbyggede data og regler.

Bygget af Ship by Morning, en AI-fabrik. Koden er lavet af AI; se `SHIPBYMORNING.md`. [English version](README.en.md).

## Funktioner

- **Katalog** med 19 danske retter (and, flæskesteg, kalkun, brunede kartofler, rødkål, risalamande m.fl.) med forberedelse, tilberedning, hviletid og ovntemperatur.
- **Egne retter** med forberedelsestid, tilberedningstid, hviletid og eventuel ovntemperatur (50–300 °C). Ugyldigt input afvises.
- **Baglæns tidsplan** med klokkeslæt fra spisetidspunktet.
- **Ovnkonflikter:** to ovnretter må overlappe ved samme temperatur, men ikke ved forskellig. Den ret, der skal flyttes, bliver lagt tidligere, og en tekst forklarer hvad der er flyttet og hvorfor. Er de to retter lige sene, bliver den korteste stående i ovnen, så den flyttede ret venter mindst muligt.
- **Synlig ventetid og ovnkonflikt:** en flyttet ret med mere end 45 min til spisetid får et ventetrin, en advarsel og plads i ovnen til genopvarmning, hvis ovnen er fri. Tidsrummet er kun plads i ovnen: retten skal varmes helt igennem ved høj varme, til den er rygende varm. Mangler pladsen, siger planen, hvad man kan gøre. Tiderne er skøn, ikke en garanti for sikker opbevaring eller gennemvarmning. Følg [Fødevarestyrelsens råd](https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/fem-raad-til-god-koekkenhygiejne). Se `SPEC.md` 1.3a.
- **Gæster** med ankomsttid. Opgaver (forberedelse, tilberedning og genopvarmning) går til den, der har færrest, men aldrig til en gæst før ankomst. Værten er der hele dagen. Hvile og ventetid er passive og har ingen ansvarlig.
- **Tjekliste** over ting, der ofte glemmes (hel mandel, is til risalamanden, batterier, affaldssække m.m.), der kan krydses af.
- **Lokal lagring:** valg, egne retter, spisetid, gæster, afkrydsninger og antal personer gemmes i `localStorage` (nøgle `juleaftensplanen:v1`) og overlever en genindlæsning. Ødelagte data giver en ren start.
- **Køkkenvisning** (T1) med "Nu" og "Næste" i stor tekst, opdateret hvert minut.
- **Print og .ics** (T1): print tidsplanen på A4, eller hent `juleaften.ics` (genereret lokalt) til kalenderen.
- **Antal personer** (T1): tilberedningstid for steg skaleres med `round(tid × √(personer / basisantal))`, og viste mængder ganges med `personer / basisantal`. And og kalkun regnes som hele fugle, én til hver 6 personer; kilder til tiderne står i `research.md`.
- Dansk og engelsk, skiftes i rammen.

Påmindelser i browseren (T2, flag `notifications`) er ikke slået til i denne version.

## Privatliv

Ingen konti, login, cookies eller analytics. Intet hentes efter første indlæsning, og der bruges ingen eksterne ressourcer, ingen AI og ingen genereret tekst. Brugerindhold vises kun som tekst, aldrig som HTML. Alt bliver i din browser.

## Udvikling

Kræver Node 24 eller nyere og pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev        # udviklingsserver
pnpm build      # typecheck og build til dist/
pnpm test       # Vitest
pnpm e2e        # Playwright mod vite preview
```

## Opbygning

- `src/tool/plan.ts`: ren planlogik (baglæns tider, ovnkonflikter, genopvarmning af flyttede retter, fordeling til gæster), uden React og DOM.
- `src/tool/dishes.ts`: katalog og tjekliste. `src/tool/ics.ts`: kalenderfil. `src/tool/storage.ts`: lagring. `src/tool/flags.ts`: feature-flags.
- `src/tool/Tool.tsx`: brugerfladen.
- `src/shipbymorning/**`: rammen (header, skifteseddel, privatliv, misbrugsknap) fra Ship by Mornings skabelon.
- `SPEC.md`: specifikation og kriterier. `tests/acceptance/`: acceptancetests.
- Stak: Vite, React 19, TypeScript strict og Tailwind v4. Bygges til en statisk side.

## Licens

Apache-2.0, se `LICENSE`.
