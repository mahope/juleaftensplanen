# Changelog

Format efter Keep a Changelog.

## [Ikke udgivet]

### Rettet

- And er sat til 3 timer og 30 min (før 2 timer og 30 min) og kalkun til 3 timer og 25 min (før 3 timer) efter den længste af de almindelige kilder, se `research.md`.
- Planen regner med én hel fugl til hver 6 personer i stedet for én meget stor.
- Planen siger, hvordan man ser, at en fugl er færdig: mindst 75 °C i låret og ikke rødt kød inde ved lårbenet.
- Flæskestegens vægt står i planen, medisterpølse skal være gennemvarm, risengrøden skal hurtigt på køl, og varm mad skal holdes på mindst 65 °C.
- Rådet ved ventetid og genopvarmning siger, at en hel steg eller fugl, der er kølet ned, ikke kan nå at blive varm igen på den korte tid.
- En gæst med en ældre gemt plan får besked om, at tiderne kan være ændret, og at en hentet kalenderfil eller udskrift skal hentes igen.
- And og kalkun får aldrig kortere tid end grundtiden, heller ikke ved 1-5 personer.
- Genopvarmning har ikke længere et minuttal eller en temperatur. Trinnet siger, at retten skal varmes helt igennem ved høj varme, til den er rygende varm. Tidsrummet er kun plads i ovnen. En ret ved lav temperatur varmes kun op i en tom ovn.
- Lang ventetid giver altid en advarsel med konkrete råd: øverst, ved trinnet, i køkkenvisningen, på print og i kalenderfilen. Kalenderfilen har nu også ventetiden med.
- Lange tider skrives som "4 timer og 40 min", linkets adresse står på print, og risalamanden siger, at grøden skal være kogt og kølet ned forinden.
- En ret, der flyttes tidligere på grund af ovnen, kunne stå færdig i timevis uden at blive varmet op igen. Med and, flæskesteg, brunede kartofler og risalamande kl. 18:00 var flæskestegen færdig 15:30. En flyttet ret, der ville vente mere end 45 min, får synlig ventetid og plads i ovnen til genopvarmning, hvis ovnen er fri. Uden plads markeres konflikten tydeligt (T0-8, `SPEC.md` 1.3a).
- Forklaringsteksten og print viser estimeret ventetid og eventuelt genopvarmningsslot, uden at garantere madens temperatur eller sikkerhed. Begge sprog advarer om manglende ovnslot og henviser til Fødevarestyrelsens råd.

### Ændret

- Er to ovnretter lige sene, bliver den korteste stående i ovnen, så den flyttede ret venter mindst muligt. I menuen ovenfor flyttes anden (venter 90 min) i stedet for flæskestegen (ventede 150 min).
- Tidsplanen har to nye trin: `reheat` (genopvarmning, kommer i `.ics`-filen) og `hold` (passiv ventetid).

## [0.1.0] - 2026-12-14

Første version, bygget natten til 2026-12-14.

### Tilføjet

- Indbygget katalog med 19 danske retter og en tjekliste med 11 punkter (T0-1, T0-6).
- Egne retter med validering (T0-2).
- Baglæns tidsplan fra spisetidspunktet (T0-3).
- Ovnkonflikter løses ved forskellig temperatur, og flytninger forklares i tekst (T0-4).
- Gæster med ankomsttid og fordeling af opgaver kun til gæster, der er kommet (T0-5).
- Lokal lagring i `localStorage` under `juleaftensplanen:v1` (T0-7).
- Køkkenvisning med "Nu" og "Næste" (T1-1).
- Print på A4 og download af `juleaften.ics` (T1-2).
- Skalering efter antal personer (T1-3).
- Dansk og engelsk.

### Ikke med

- Påmindelser i browseren (T2-1): koden er bag flaget `notifications`, som er slået fra.
- Indkøbsliste med priser og deling mellem enheder (ikke mål).
