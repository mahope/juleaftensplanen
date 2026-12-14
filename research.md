# Research: Juleaftensplanen

Grundlag: kun `/in/research/1.json`. Der er ikke brugt andre kilder.

## Konklusion

- **Findes allerede:** delvist. Der findes flere værktøjer, der planlægger baglæns fra spisetid og opdager konflikter i ovnen. Ingen af dem har dansk julemenu, gæster med ankomsttid, der får opgaver, eller en tjekliste over ting, der ofte glemmes.
- **Anbefalet stak:** Vite, React 19, TypeScript strict og Tailwind v4 (`vite-react-ts-tailwind`). Det passer med `stak_hint` og med skabelonen i repoet.

## Lignende værktøjer (kun som idéer)

Licensen er ikke bekræftet for nogen af dem. Vi kopierer ingen kode; de bruges kun som inspiration.

| Projekt | Hvad det kan | Hvad mangler i forhold til os |
|---|---|---|
| github.com/johanthegoatt/readyby | Regner baglæns fra spisetid med hviletid og tjekker for ovnkonflikt ved forskellig temperatur | Dansk indhold, gæster, tjekliste |
| github.com/loganpendragonmultiverse/dinner-finish-together | Varigheder, hviletider, timere, delt ovn, plan der kan printes, backup som JSON | Dansk indhold, gæster, tjekliste |
| github.com/jamiegoldsworthy-maker/roast-timer | PWA med forberedelse, forvarmning, parallelle trin, hvilevinduer og presets (Christmas Dinner) | Dansk indhold, gæster |
| github.com/iLanis-agent/platedline | Planlægger uden build og backend, opdager ovnkonflikt ved overlap | Dansk indhold, gæster, tjekliste |

Det, vi tilføjer: et indbygget dansk retkatalog, opgaver fordelt til gæster ud fra ankomsttid, en tjekliste til julen, stor tekst i en køkkenvisning og eksport til .ics.

## Domænedata (kun til kontrol af tider)

Kilderne har ingen åben licens, så vi kopierer ikke tekst. Tallene bruges kun til at tjekke, at vores egne standardtider er realistiske.

- **Danish Crown** (spisning kl. 19): and i ovnen kl. 16 i ca. 2 timer, flæskesteg i ovnen kl. 17 i ca. 1 time og 30 min. hviletid. Forberedelse sker dagene før.
- **Ringstedet** (spisning kl. 18.30): flæskesteg i ovnen kl. 15.55 og ud kl. 18.00, hvorefter den hviler. Derefter kommer and og rødkål i ovnen kl. 18.10. Det viser tydeligt, at **ovnen er flaskehalsen**, og at retter skal ind i ovnen efter hinanden.
- **Isabellas** (spisning kl. 18): flæskesteg i ovnen kl. 16. Anden laves dagen før, parteres og varmes kl. 17.45. Det viser, at en ret kan forberedes dagen før og kun skal genopvarmes kort.
- **DR Mad**: flæskesteg i ovnen kl. 16 og udskæring ca. kl. 17.50. Tiderne afhænger af spisetid og metode.
- **hoerup.dk**: langtidsstegning ved 130 °C i ca. 5 timer og grill på sværen til sidst. Det er et godt testtilfælde for en ovnkonflikt (130 °C mod 200 °C og grill).
- **Wikipedia, Risalamande** (CC BY-SA, vi bruger kun fakta): hakkede mandler, kirsebærsauce og én hel mandel til mandelgaven. Risengrøden laves ofte den 23. december. Det støtter tjeklisten: hel mandel, fløde, is og kirsebærsauce.

## Følger for designet

1. **Retmodel:** forberedelsestid, tilberedningstid, hviletid, ovnbrug, temperatur, om retten kan laves dagen før, og om tiden afhænger af antal personer (steg). Mindst 15 retter med standardtider, som vi selv skriver.
2. **Planlægning:** regn baglæns fra spisetid. Ovnen er én ressource. To ovnretter må gerne overlappe ved samme temperatur. Ved forskellig temperatur flyttes den ene tidligere (eller ind i en anden rets hviletid), og planen forklarer flytningen i en fast tekstskabelon. Hviletid frigør ovnen, sådan som Ringstedet-eksemplet viser.
3. **Tests:** brug eksemplerne ovenfor som fixtures for realistiske tider (for eksempel spisning kl. 18.30 med flæskesteg, and og rødkål og en konflikt). Medtag også langtidsstegning ved 130 °C over for 200 °C.
4. **Gæster:** en opgave kan kun tildeles en gæst, hvis opgaven starter ved eller efter gæstens ankomsttid. Ellers går den til værten.
5. **Forbud:** alt indhold er bundtet, så der er ingen netværkskald og ingen eksterne skrifttyper. Data gemmes i localStorage, og der bruges ingen cookies. Brugertekst renderes kun som tekst i React, aldrig med `dangerouslySetInnerHTML`. Ingen AI.
