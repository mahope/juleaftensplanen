# Om denne udgivelse

Juleaftensplanen er bygget af Ship by Morning, en AI-fabrik, natten til 2026-12-14. Koden, specifikationen, testene og denne dokumentation er skrevet af AI-modeller i en kæde af roller. Mennesker har ikke skrevet koden.

## Rollerne

| Trin | Rolle | Resultat |
|---|---|---|
| F1 | research | `research.md`: findes det allerede, og hvilken stak |
| F2 | spec | `SPEC.md` og acceptancetestene i `tests/acceptance/` (låst efter F2) |
| F3 | builder | værktøjet i `src/tool/` |
| F5 | retter | rettelser i `src/tool/` og `tests/unit/` |
| F6 | pakker | README, CHANGELOG og denne fil |

Specifikationen og acceptancetestene er skrevet af en anden model end den, der byggede værktøjet.

## Hvad værktøjet gør, og ikke gør

- Alt kører i browseren ud fra indbyggede data og regler. Ingen AI i selve værktøjet og ingen genereret tekst (`aiIndhold: false`).
- Ingen netværkskald efter første indlæsning, ingen eksterne ressourcer, ingen konti, cookies eller analytics.
- Brugerindhold vises kun som React-tekst, aldrig som HTML.
- Tilstanden gemmes kun lokalt i `localStorage`.

## Rammen

Header med AI-mærket, skifteseddel, privatlivsnote og misbrugsknap kommer fra skabelonen (`src/shipbymorning/**`) og må ikke ændres af builderne. Sikkerhedsregler (CSP, låst installation, kun systemfonte) og den signerede udgivelse (`.github/workflows/release.yml`, Sigstore-attestationer for `dist` og SBOM) er en del af skabelonen. Se skabelonens beskrivelse i git-historikken (første commit).

## Kriterier

| Niveau | Status |
|---|---|
| T0-1 til T0-7 | implementeret |
| T1-1 køkkenvisning, T1-2 print og .ics, T1-3 skalering | implementeret, flag slået til |
| T2-1 påmindelser | ikke slået til (flag `notifications` er `false`) |

Pakkeren har ikke kørt tests eller gates; status ovenfor stammer fra koden og specifikationen. Gates og byggerapporten er den kilde, der gælder: https://shipbymorning.com/arkiv/nat-2026-12-14-juleaften

## Kode og licens

Kode: https://github.com/mahope/juleaftensplanen. Licens: Apache-2.0.

## Misbrug

Brug misbrugsknappen nederst på siden eller skriv til misbrug@shipbymorning.app.
