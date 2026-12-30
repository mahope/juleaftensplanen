// Indbygget katalog og tjekliste. Tiderne er vores egne standardtider (se research.md).
// Ingen tekst er kopieret fra kilderne.

export interface Dish {
  id: string;
  name: string;
  prepMin: number;
  cookMin: number;
  restMin: number;
  ovenTempC: number | null;
  scalesWithPeople?: boolean;
  basePeople?: number;
  /** Hel fugl: én pr. basePeople personer, hver på amount. Tiden går aldrig under cookMin. Kilder: research.md. */
  wholeBird?: boolean;
  /** Vist mængde for basePeople (fx kg kød). Skaleres med people / basePeople. */
  amount?: { value: number; unit: string };
}

export const DISHES: Dish[] = [
  { id: 'and', name: 'And', prepMin: 30, cookMin: 210, restMin: 20, ovenTempC: 160, scalesWithPeople: true, basePeople: 6, amount: { value: 3.5, unit: 'kg' }, wholeBird: true },
  { id: 'flaeskesteg', name: 'Flæskesteg', prepMin: 20, cookMin: 90, restMin: 20, ovenTempC: 200, scalesWithPeople: true, basePeople: 6, amount: { value: 2, unit: 'kg' } },
  { id: 'kalkun', name: 'Kalkun', prepMin: 30, cookMin: 205, restMin: 30, ovenTempC: 170, scalesWithPeople: true, basePeople: 6, amount: { value: 4.5, unit: 'kg' }, wholeBird: true },
  { id: 'brunede-kartofler', name: 'Brunede kartofler', prepMin: 15, cookMin: 20, restMin: 0, ovenTempC: null },
  { id: 'hvide-kartofler', name: 'Hvide kartofler', prepMin: 15, cookMin: 25, restMin: 0, ovenTempC: null },
  { id: 'hasselbagte-kartofler', name: 'Hasselbagte kartofler', prepMin: 20, cookMin: 50, restMin: 0, ovenTempC: 200 },
  { id: 'floedekartofler', name: 'Flødekartofler', prepMin: 20, cookMin: 60, restMin: 10, ovenTempC: 180 },
  { id: 'roedkaal', name: 'Rødkål', prepMin: 15, cookMin: 60, restMin: 0, ovenTempC: null },
  { id: 'brun-sovs', name: 'Brun sovs', prepMin: 10, cookMin: 20, restMin: 0, ovenTempC: null },
  { id: 'medisterpoelse', name: 'Medisterpølse', prepMin: 5, cookMin: 30, restMin: 0, ovenTempC: null },
  { id: 'groenlangkaal', name: 'Grønlangkål', prepMin: 20, cookMin: 30, restMin: 0, ovenTempC: null },
  { id: 'rosenkaal', name: 'Rosenkål med bacon', prepMin: 15, cookMin: 15, restMin: 0, ovenTempC: null },
  { id: 'glaserede-guleroedder', name: 'Glaserede gulerødder', prepMin: 10, cookMin: 15, restMin: 0, ovenTempC: null },
  { id: 'aebler-svesker', name: 'Æbler og svesker', prepMin: 15, cookMin: 0, restMin: 0, ovenTempC: null },
  { id: 'waldorfsalat', name: 'Waldorfsalat', prepMin: 20, cookMin: 0, restMin: 0, ovenTempC: null },
  { id: 'roedkaalssalat', name: 'Rødkålssalat', prepMin: 20, cookMin: 0, restMin: 0, ovenTempC: null },
  { id: 'lune-flutes', name: 'Lune flutes', prepMin: 0, cookMin: 10, restMin: 0, ovenTempC: 200 },
  { id: 'risalamande', name: 'Risalamande', prepMin: 20, cookMin: 0, restMin: 0, ovenTempC: null },
  { id: 'kirsebaersauce', name: 'Kirsebærsauce', prepMin: 5, cookMin: 10, restMin: 0, ovenTempC: null },
];

export interface ChecklistItem {
  id: string;
  text: string;
  textEn: string;
}

export const CHECKLIST: ChecklistItem[] = [
  { id: 'mandel', text: 'Hel mandel til mandelgaven', textEn: 'Whole almond for the almond present' },
  { id: 'mandelgave', text: 'Mandelgaven er købt og pakket ind', textEn: 'Almond present bought and wrapped' },
  { id: 'is', text: 'Is til risalamanden', textEn: 'Ice cream to go with the risalamande' },
  { id: 'floede', text: 'Piskefløde til risalamanden', textEn: 'Whipping cream for the risalamande' },
  { id: 'batterier', text: 'Batterier til gaver og legetøj', textEn: 'Batteries for presents and toys' },
  { id: 'affaldssaekke', text: 'Affaldssække til gavepapir', textEn: 'Bin bags for wrapping paper' },
  { id: 'stearinlys', text: 'Stearinlys til bordet og juletræet', textEn: 'Candles for the table and the tree' },
  { id: 'stegetermometer', text: 'Stegetermometer ligger fremme', textEn: 'Meat thermometer is out' },
  { id: 'tape', text: 'Tape, saks og navnekort til gaverne', textEn: 'Tape, scissors and gift tags' },
  { id: 'sovs', text: 'Sovskulør og ribsgelé til sovsen', textEn: 'Gravy browning and redcurrant jelly for the gravy' },
  { id: 'koeleskab', text: 'Plads i køleskabet til risalamanden', textEn: 'Room in the fridge for the risalamande' },
];
