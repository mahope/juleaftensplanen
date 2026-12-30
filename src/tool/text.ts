// Faste UI-tekster på dansk og engelsk. Ingen genereret tekst.
import { ADVICE, MAX_WAIT_MIN, duration, formatTime, joinList, type Birds, type Move, type Task, type TaskKind } from './plan';

/** Klokkeslæt i en engelsk forklaringstekst. Dagen før nævnes, så 23:30 ikke forveksles med aftenen. */
function clockEn(min: number): string {
  if (min >= 0) return formatTime(min);
  const n = Math.ceil(-min / 1440);
  return `${formatTime(min)} ${n === 1 ? 'the day before' : `${n} days before`}`;
}

/** '4 hours 40 min' */
function durationEn(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  const hours = h === 1 ? '1 hour' : `${h} hours`;
  return m === 0 ? hours : `${hours} ${m} min`;
}

/** English equivalent of ADVICE in plan.ts. */
const ADVICE_EN: typeof ADVICE = {
  heat: 'Heat the dish all the way through on high heat until it is steaming hot',
  hold: 'Keep it properly hot, or cool it down quickly',
  notOut: 'Do not leave it at room temperature. If you keep it hot, it must be at least 65 °C the whole time.',
  slot: 'This is space in the oven, not the time it takes. It may take longer.',
  noRoast: 'A whole roast or bird that has been cooled down cannot get hot again in that short time. Keep it hot instead.',
  noRoom: 'There is no space in the oven to heat the food again.',
  options:
    'Choose dishes that can share the oven at the same temperature, take a dish off the menu, or make a dish the day before and cool it down quickly. Chilled food must be heated all the way through on high heat until it is steaming hot before you eat.',
};

/** English equivalent of holdReason in plan.ts. */
function holdTextEn(m: Move): string {
  const eat = m.doneMin + m.waitMin;
  const done = `${m.dishName}: cooking and resting are scheduled to finish at ${clockEn(m.doneMin)}, ${durationEn(m.waitMin)} before dinner at ${clockEn(eat)}.`;
  if (m.waitMin <= MAX_WAIT_MIN) return `${done} Keep the food at 65 °C or more until you eat.`;
  if (!m.reheat) return `${done} Warning: ${ADVICE_EN.noRoom} Follow the advice at the waiting time in the schedule.`;
  return `${done} There is space in the oven to heat the food again at ${clockEn(m.reheat.startMin)}–${clockEn(m.reheat.endMin)}. Follow the advice in the schedule.`;
}

export const text = {
  da: {
    eatAt: 'Spisetid',
    people: 'Antal personer',
    peopleHint: 'Vejledende stegetider og mængder skaleres efter antal personer. And og kalkun regnes som hele fugle, én til hver 6 personer.',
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
    foodSafety: 'Vejledende tidsplan, ikke en fødevaresikkerhedsvurdering. Ved varme retter: Kontrollér madens faktiske temperatur, og sørg for, at den er gennemvarm. Hold maden varm på mindst 65 °C, eller køl den hurtigt ned og opbevar den koldt indtil grundig genopvarmning. Lad ikke tilberedt mad stå ved stuetemperatur i ventetiden.',
    foodSafetyLink: 'Fødevarestyrelsens råd om god køkkenhygiejne',
    birdLink: '75 °C i låret er vores råd. Sundhedsmyndigheden i South Australia skriver også mindst 75 °C i hel fugl (på engelsk)',
    longWait: (names: string[]) =>
      `Lang ventetid for ${joinList(names, 'og')}: Maden er færdig mere end ${MAX_WAIT_MIN} min, før I spiser. Hold den på mindst 65 °C hele tiden, eller køl den hurtigt ned, og varm den helt igennem ved høj varme, til den er rygende varm.`,
    ovenConflict: (names: string[]) => `Ovnkonflikt for ${joinList(names, 'og')}: ${ADVICE.noRoom} ${ADVICE.options}`,
    advice: ADVICE,
    duration,
    bird: (b: Birds, reservedMin: number) => {
      const kg = b.kg.toLocaleString('da-DK');
      const time =
        b.count === 1
          ? `Tiden er et skøn for en fugl på højst ${kg} kg, så sæt ekstra tid af.`
          : `Regn med ${b.count} fugle på højst ${kg} kg. Tiden gælder én ovn med alle fuglene i: Én fugl er sat til ${duration(b.cookMin)}, og planen sætter ${duration(reservedMin)} af, fordi flere fugle kan tage længere. Det er et skøn, så sæt ekstra tid af. Fuglene skal kunne ligge ved siden af hinanden. Kan de ikke det, er der brug for en ovn mere eller en ret færre.`;
      return `${time} Tø ${b.count === 1 ? 'fuglen' : 'fuglene'} helt op først. En fyldt fugl skal have længere tid, og fyldet skal også være mindst 75 °C. Tjek altid ${b.count === 1 ? 'fuglen' : 'hver fugl'}, før I spiser: Fjerkræ skal være helt gennemstegt. Mål i den tykkeste del af låret uden at røre benet; der skal være mindst 75 °C. Tjek også helt inde ved lårbenet. Er kødet rødt eller lyserødt dér, eller er der under 75 °C, skal fuglen have længere tid.`;
    },
    birdAmount: (b: Birds) => `${b.count > 1 ? `${b.count} × ` : ''}${b.kg.toLocaleString('da-DK')}`,
    oldPlan: 'Tiderne i din gemte plan kan være ændret, fordi vi har rettet stegetider og råd. Se planen igennem. Har du hentet kalenderfilen eller printet planen, så slet den gamle og hent eller print den igen.',
    oldPlanOk: 'OK, jeg har set det',
    roast: (kg: number) => `Tiden er et skøn for en steg på ca. ${kg.toLocaleString('da-DK')} kg. En tungere steg skal have længere tid.`,
    sausage: 'Medisterpølse skal være gennemvarm helt ind i midten, før I spiser den.',
    ricePudding: 'Grøden skal være kogt forinden, kølet hurtigt ned og sat på køl.',
    dayBefore: 'dagen før',
    daysBefore: (n: number) => (n === 1 ? 'dagen før' : `${n} dage før`),
    errTooMany: 'Der kan højst være 100. Fjern en, før du tilføjer flere.',
    kind: {
      prep: 'Forbered',
      cook: 'Tilbered',
      rest: 'Hviler',
      hold: 'venter',
    } satisfies Record<Exclude<TaskKind, 'reheat'>, string>,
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
    peopleHint: 'Estimated roasting times and amounts scale with the number of people. And (duck) and Kalkun (turkey) are counted as whole birds, one for every 6 people.',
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
    foodSafety: 'Estimated schedule, not a food safety assessment. For hot dishes, check the actual food temperature and make sure the food is heated through. Keep it hot at 65 °C or more, or cool it quickly and keep it refrigerated until thorough reheating. Do not leave cooked food at room temperature during the wait.',
    foodSafetyLink: 'Danish food authority’s kitchen hygiene guidance (in Danish)',
    birdLink: '75 °C in the thigh is our advice. The health authority in South Australia also says at least 75 °C for whole poultry',
    longWait: (names: string[]) =>
      `Long wait for ${joinList(names, 'and')}: The food is ready more than ${MAX_WAIT_MIN} min before you eat. Keep it at 65 °C or more the whole time, or cool it down quickly and heat it all the way through on high heat until it is steaming hot.`,
    ovenConflict: (names: string[]) => `Oven conflict for ${joinList(names, 'and')}: ${ADVICE_EN.noRoom} ${ADVICE_EN.options}`,
    advice: ADVICE_EN,
    duration: durationEn,
    bird: (b: Birds, reservedMin: number) => {
      const kg = b.kg.toLocaleString('en-GB');
      const time =
        b.count === 1
          ? `The time is an estimate for a bird of at most ${kg} kg, so allow extra time.`
          : `Plan for ${b.count} birds of at most ${kg} kg. The time is for one oven with all the birds in it: One bird is set to ${durationEn(b.cookMin)}, and the plan sets aside ${durationEn(reservedMin)} because several birds may take longer. It is an estimate, so allow extra time. The birds must fit side by side. If they do not, you need another oven or one dish less.`;
      return `${time} Thaw the ${b.count === 1 ? 'bird' : 'birds'} completely first. A stuffed bird needs more time, and the stuffing must also reach at least 75 °C. Always check ${b.count === 1 ? 'the bird' : 'every bird'} before you eat: Poultry must be cooked all the way through. Measure in the thickest part of the thigh without touching the bone; it must be at least 75 °C. Also check right in by the thigh bone. If the meat there is red or pink, or it is below 75 °C, the bird needs more time.`;
    },
    birdAmount: (b: Birds) => `${b.count > 1 ? `${b.count} × ` : ''}${b.kg.toLocaleString('en-GB')}`,
    oldPlan: 'The times in your saved plan may have changed because we have corrected roasting times and advice. Check the plan. If you have downloaded the calendar file or printed the plan, delete the old one and download or print it again.',
    oldPlanOk: 'OK, I have seen it',
    roast: (kg: number) => `The time is an estimate for a roast of approx. ${kg.toLocaleString('en-GB')} kg. A heavier roast needs more time.`,
    sausage: 'Medister sausage must be hot all the way to the centre before you eat it.',
    ricePudding: 'The rice pudding must be cooked beforehand, cooled quickly and put in the fridge.',
    dayBefore: 'the day before',
    daysBefore: (n: number) => (n === 1 ? 'the day before' : `${n} days before`),
    errTooMany: 'There can be at most 100. Remove one before adding more.',
    kind: {
      prep: 'Prepare',
      cook: 'Cook',
      rest: 'Rest',
      hold: 'is waiting',
    } satisfies Record<Exclude<TaskKind, 'reheat'>, string>,
    inOven: (t: number) => `in the oven at ${t} °C`,
    host: 'Host',
    eat: 'Dinner',
    moves: 'Moved to avoid a double-booked oven',
    moveText: (m: Move) =>
      `${m.dishName} has been moved ${durationEn(m.shiftMin)} earlier because the oven is used for ${joinList(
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

/** Trinnets overskrift i tidsplanen, køkkenvisningen, på print og i kalenderfilen. */
export function taskTitle(t: Task, s: Text): string {
  // Genopvarmning får aldrig en temperatur eller et minuttal: retten skal være rygende varm, uanset hvor lang tid det tager.
  if (t.kind === 'reheat') return `${t.dishName}: ${s.advice.heat}`;
  if (t.kind === 'hold') return `${t.dishName} ${s.kind.hold}: ${s.advice.hold}`;
  if (t.kind === 'cook' && t.ovenTempC !== null) return `${s.kind.cook} ${t.dishName} ${s.inOven(t.ovenTempC)}`;
  return `${s.kind[t.kind]} ${t.dishName}`;
}

/** Rådet, der hører til trinnet, eller tom tekst. Står alle de steder, overskriften gør. */
export function taskNote(t: Task, tasks: Task[], s: Text): string {
  if (t.kind === 'cook' && t.birds) return s.bird(t.birds, t.endMin - t.startMin);
  if (t.kind === 'cook' && t.roastKg !== undefined) return s.roast(t.roastKg);
  if (t.kind === 'cook' && t.dishId === 'medisterpoelse') return s.sausage;
  if (t.kind === 'reheat') return `${s.advice.slot} ${s.advice.noRoast}`;
  if (t.kind === 'hold') {
    const hasSlot = tasks.some((x) => x.kind === 'reheat' && x.dishId === t.dishId);
    return hasSlot ? `${s.advice.notOut} ${s.advice.noRoast}` : `${s.advice.notOut} ${s.advice.noRoom} ${s.advice.options}`;
  }
  if (t.kind === 'prep' && t.dishId === 'risalamande') return s.ricePudding;
  return '';
}
