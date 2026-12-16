// Faste UI-tekster på dansk og engelsk. Ingen genereret tekst.
import { MAX_WAIT_MIN, formatTime, joinList, type Move, type TaskKind } from './plan';

/** Klokkeslæt i en engelsk forklaringstekst. Dagen før nævnes, så 23:30 ikke forveksles med aftenen. */
function clockEn(min: number): string {
  if (min >= 0) return formatTime(min);
  const n = Math.ceil(-min / 1440);
  return `${formatTime(min)} ${n === 1 ? 'the day before' : `${n} days before`}`;
}

/** Hvad der sker med en flyttet ret, når den er færdig (engelsk pendant til holdReason i plan.ts). */
function holdTextEn(m: Move): string {
  const eat = m.doneMin + m.waitMin;
  const done = `${m.dishName} is done at ${clockEn(m.doneMin)} and is kept warm under foil`;
  if (m.waitMin <= MAX_WAIT_MIN) return `${done} until ${clockEn(eat)}.`;
  if (!m.reheat) return `${done} until ${clockEn(eat)}. The oven is busy, so it cannot be reheated before dinner.`;
  const min = m.reheat.endMin - m.reheat.startMin;
  const tail =
    m.reheat.endMin === eat
      ? `, so it is hot at ${clockEn(eat)}`
      : ` and is then kept warm under foil until ${clockEn(eat)}`;
  return `${done}. It gets ${min} min at ${m.tempC} °C from ${clockEn(m.reheat.startMin)}${tail}.`;
}

export const text = {
  da: {
    eatAt: 'Spisetid',
    people: 'Antal personer',
    peopleHint: 'Stegetider og mængder skaleres efter antal personer.',
    basics: 'Hvornår spiser I?',
    catalog: 'Vælg menuen',
    catalogHint: 'Kryds de retter af, I skal have.',
    prep: 'Forb.',
    cook: 'Tilb.',
    rest: 'Hvile',
    min: 'min',
    noOven: 'Ingen ovn',
    approx: 'ca.',
    custom: 'Egen ret',
    customHint: 'Skriv en ret, der ikke står i listen.',
    name: 'Navn på retten',
    prepField: 'Forberedelse (minutter)',
    cookField: 'Tilberedning (minutter)',
    restField: 'Hviletid (minutter)',
    usesOven: 'Bruger ovnen',
    ovenTemp: 'Ovntemperatur (°C)',
    addDish: 'Tilføj ret',
    customList: 'Dine egne retter',
    remove: (n: string) => `Fjern ${n}`,
    removeLabel: 'Fjern',
    errName: 'Skriv et navn på retten (højst 80 tegn).',
    errMinutes: 'Minutter skal være hele tal fra 0 til 600.',
    errZero: 'Forberedelse og tilberedning kan ikke begge være 0.',
    errTemp: 'Ovntemperaturen skal være et helt tal fra 50 til 300 °C.',
    guests: 'Gæster',
    guestsHint: 'Gæster får kun opgaver, der starter efter, de er kommet.',
    guestName: 'Gæstens navn',
    arrival: 'Ankomst',
    addGuest: 'Tilføj gæst',
    errGuestName: 'Skriv gæstens navn (højst 80 tegn).',
    errGuestDup: 'Der er allerede en gæst med det navn. Skriv fx et efternavn med.',
    errArrival: 'Vælg et ankomsttidspunkt.',
    arrives: (t: string) => `kommer ${t}`,
    taskCount: (n: number) => (n === 1 ? '1 opgave' : `${n} opgaver`),
    noGuests: 'Ingen gæster endnu. Værten laver det hele.',
    schedule: 'Tidsplan',
    scheduleEmpty: 'Vælg retter eller tilføj en egen ret, så kommer tidsplanen her.',
    dayBefore: 'dagen før',
    daysBefore: (n: number) => (n === 1 ? 'dagen før' : `${n} dage før`),
    errTooMany: 'Der kan højst være 100. Fjern en, før du tilføjer flere.',
    kind: {
      prep: 'Forbered',
      cook: 'Tilbered',
      rest: 'Hviler',
      reheat: 'Genopvarm',
      hold: 'holdes varm under folie',
    } satisfies Record<TaskKind, string>,
    inOven: (t: number) => `i ovnen ved ${t} °C`,
    host: 'Værten',
    eat: 'Spisning',
    moves: 'Det er flyttet for at undgå dobbeltbooket ovn',
    moveText: (m: Move) => m.reason,
    kitchen: 'Køkkenvisning',
    kitchenClose: 'Luk køkkenvisning',
    now: 'Nu',
    next: 'Næste',
    enjoy: 'Velbekomme',
    nothingNow: 'Ingen opgave lige nu',
    print: 'Print',
    ics: 'Hent .ics',
    checklist: 'Ting, der ofte bliver glemt',
    checklistHint: 'Kryds af, når det er klaret.',
  },
  en: {
    eatAt: 'Dinner time',
    people: 'Number of people',
    peopleHint: 'Roasting times and amounts scale with the number of people.',
    basics: 'When are you eating?',
    catalog: 'Choose the menu',
    catalogHint: 'Tick the dishes you are having.',
    prep: 'Prep',
    cook: 'Cook',
    rest: 'Rest',
    min: 'min',
    noOven: 'No oven',
    approx: 'approx.',
    custom: 'Your own dish',
    customHint: 'Add a dish that is not in the list.',
    name: 'Name of the dish',
    prepField: 'Preparation (minutes)',
    cookField: 'Cooking (minutes)',
    restField: 'Resting (minutes)',
    usesOven: 'Uses the oven',
    ovenTemp: 'Oven temperature (°C)',
    addDish: 'Add dish',
    customList: 'Your own dishes',
    remove: (n: string) => `Remove ${n}`,
    removeLabel: 'Remove',
    errName: 'Enter a name for the dish (at most 80 characters).',
    errMinutes: 'Minutes must be whole numbers from 0 to 600.',
    errZero: 'Preparation and cooking cannot both be 0.',
    errTemp: 'The oven temperature must be a whole number from 50 to 300 °C.',
    guests: 'Guests',
    guestsHint: 'Guests only get tasks that start after they have arrived.',
    guestName: 'Guest name',
    arrival: 'Arrival',
    addGuest: 'Add guest',
    errGuestName: 'Enter the guest’s name (at most 80 characters).',
    errGuestDup: 'There is already a guest with that name. Add a surname, for example.',
    errArrival: 'Choose an arrival time.',
    arrives: (t: string) => `arrives ${t}`,
    taskCount: (n: number) => (n === 1 ? '1 task' : `${n} tasks`),
    noGuests: 'No guests yet. The host does everything.',
    schedule: 'Schedule',
    scheduleEmpty: 'Choose dishes or add your own, and the schedule appears here.',
    dayBefore: 'the day before',
    daysBefore: (n: number) => (n === 1 ? 'the day before' : `${n} days before`),
    errTooMany: 'There can be at most 100. Remove one before adding more.',
    kind: {
      prep: 'Prepare',
      cook: 'Cook',
      rest: 'Rest',
      reheat: 'Reheat',
      hold: 'is kept warm under foil',
    } satisfies Record<TaskKind, string>,
    inOven: (t: number) => `in the oven at ${t} °C`,
    host: 'Host',
    eat: 'Dinner',
    moves: 'Moved to avoid a double-booked oven',
    moveText: (m: Move) =>
      `${m.dishName} has been moved ${m.shiftMin} min earlier because the oven is used for ${joinList(
        m.blockers.map((b) => `${b.name} at ${b.tempC} °C`),
        'and',
      )}. ${m.dishName} needs ${m.tempC} °C. ${holdTextEn(m)}`,
    kitchen: 'Kitchen view',
    kitchenClose: 'Close kitchen view',
    now: 'Now',
    next: 'Next',
    enjoy: 'Enjoy your meal',
    nothingNow: 'No task right now',
    print: 'Print',
    ics: 'Download .ics',
    checklist: 'Things that are often forgotten',
    checklistHint: 'Tick them off when they are done.',
  },
};

export type Text = (typeof text)['da'];
