# Changelog

Format efter Keep a Changelog.

## [Ikke udgivet]

### Rettet

- En ret, der flyttes tidligere på grund af ovnen, kunne stå færdig i timevis uden at blive varmet op igen. Med and, flæskesteg, brunede kartofler og risalamande kl. 18:00 var flæskestegen færdig 15:30. En flyttet ret, der ville vente mere end 45 min, får synlig ventetid og et foreslået ovnslot på op til 15 min, hvis ovnen er fri ved dens temperatur. Uden slot markeres konflikten tydeligt (T0-8, `SPEC.md` 1.3a).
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
