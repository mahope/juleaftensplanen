# Research: Juleaftensplanen

Grundlag: `/in/research/1.json`. Stegetider og temperatur for hele fugle er slået op særskilt 30/12-2026, se "Hele fugle".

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

## Hele fugle (slået op 30/12-2026)

Tiderne er skøn. Kilderne er uenige, så vi bruger den længste af de almindelige. Ingen af dem er målt af os.

| Fugl | Tid | Regnestykke | Kilder |
|---|---|---|---|
| And, højst 3,5 kg, 160 °C | 210 min | 60 min pr. kg × 3,5 kg | [Madens Verden](https://madensverden.dk/stegetid-paa-and-vaegt-tid-ovn/): 3,5 time til 3,5 kg ved 160 °C **varmluft**. Kortere: [proberegner.dk](https://www.proberegner.dk/beregnere/stegetid-and/) 45 min pr. kg ved 160-175 °C (158 min) og [Berghoff](https://www.berghoff.dk/blogs/opskrifter/andesteg) ca. 2 timer og 45 min til 3 kg ved 160 °C i **almindelig ovn**, til sidst 220 °C (55 min pr. kg, 193 min) |
| Kalkun, højst 4,5 kg, 170 °C | 205 min | 45 min pr. kg × 4,5 kg = 202,5, rundet op | [Madens Verden](https://madensverden.dk/stegetid-paa-kalkun-pr-kilo-ovn/), [Nemlig](https://www.nemlig.com/opskrifter/madleksikon/kalkun) og [Louises Madblog](https://www.louisesmadblog.dk/helstegt-kalkun/): 45 (40-45) min pr. kg ved 160 °C i **almindelig ovn** |

- Vi har ingen kilde til kalkun ved netop 170 °C. 205 min er regnet efter tiden ved 160 °C og er derfor ikke for kort af den grund.
- **Flere fugle:** én til hver 6 personer og aldrig større end vægten i tabellen. Tiden i planen vokser som før med `√(personer / 6)`, fordi flere fugle i samme ovn kan tage længere. Det er vores valg; vi har ingen kilde til, hvor meget længere.
- **Færdig:** 75 °C i den tykkeste del af låret uden at røre benet er vores råd. [SA Health](https://www.sahealth.sa.gov.au/wps/wcm/connect/public+content/sa+health+internet/conditions/food+safety/keeping+your+food+safe/thawing+cooking+cooling+and+reheating+food), sundhedsmyndigheden i South Australia, skriver om hel fugl: "use a probe thermometer by sticking it into the thickest part of the bird. It should be at least 75ºC". De skriver også, at man kan trække låret ud og se, at der ikke er lyserødt kød ("no pink meat"). [Mattilsynet](https://www.mattilsynet.no/mat-og-drikke/forbrukere/mat-i-sommervarmen) i Norge bruger mindst 75 grader om gennemstegt fjerkræ. Ingen af dem nævner en holdetid ved 75 °C. SA Health skriver "den tykkeste del af fuglen", ikke låret.
- **Fødevarestyrelsen** nævner ikke 75 °C om fjerkræ, kun om hakkebøf. De skriver, at fjerkræ bør være helt gennemstegt, at man kan se, om en kylling er rød helt inde ved lårbenet, og at mad, der holdes varm, ikke må komme under 65 °C ([varm mad](https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/fem-raad-til-god-koekkenhygiejne/varm-mad-ordentligt-op)).

## Følger for designet

1. **Retmodel:** forberedelsestid, tilberedningstid, hviletid, ovnbrug, temperatur, om retten kan laves dagen før, og om tiden afhænger af antal personer (steg). Mindst 15 retter med standardtider, som vi selv skriver.
2. **Planlægning:** regn baglæns fra spisetid. Ovnen er én ressource. To ovnretter må gerne overlappe ved samme temperatur. Ved forskellig temperatur flyttes den ene tidligere (eller ind i en anden rets hviletid), og planen forklarer flytningen i en fast tekstskabelon. Hviletid frigør ovnen, sådan som Ringstedet-eksemplet viser.
3. **Tests:** brug eksemplerne ovenfor som fixtures for realistiske tider (for eksempel spisning kl. 18.30 med flæskesteg, and og rødkål og en konflikt). Medtag også langtidsstegning ved 130 °C over for 200 °C.
4. **Gæster:** en opgave kan kun tildeles en gæst, hvis opgaven starter ved eller efter gæstens ankomsttid. Ellers går den til værten.
5. **Forbud:** alt indhold er bundtet, så der er ingen netværkskald og ingen eksterne skrifttyper. Data gemmes i localStorage, og der bruges ingen cookies. Brugertekst renderes kun som tekst i React, aldrig med `dangerouslySetInnerHTML`. Ingen AI.
