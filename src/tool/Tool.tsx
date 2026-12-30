// Juleaftensplanen: vælg retter, angiv spisetid, få en baglæns tidsplan.
// Al brugertekst renderes som React-tekst, aldrig som HTML.
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useLang } from '../shipbymorning/Frame';
import { FLAGS } from './flags';
import { buildIcs } from './ics';
import {
  CHECKLIST,
  DISHES,
  MAX_MIN,
  MAX_NAME,
  MAX_WAIT_MIN,
  birdsFor,
  buildPlan,
  createCustomDish,
  formatTime,
  isPassive,
  isValidOvenTemp,
  parseTime,
  scaledAmount,
  scaledCookMin,
  type Dish,
  type Task,
} from './plan';
import { DEFAULT_STATE, MAX_ITEMS, RULES_VERSION, guestKey, isOldPlan, loadState, saveState, type AppState } from './storage';
import { taskNote, taskTitle, text, type Text } from './text';
import './tool.css';

const browserStorage = (): Storage | undefined => {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
};

const safeParse = (hhmm: string, fallback: number): number => {
  try {
    return parseTime(hhmm);
  } catch {
    return fallback;
  }
};

const inputCls =
  'mt-1 block w-full rounded-md border border-line bg-field px-3 py-2 text-base text-ink focus-visible:border-ink disabled:opacity-50';
const btnCls =
  'inline-flex min-h-11 items-center rounded-md border border-ink px-4 text-sm font-medium text-ink hover:bg-ink hover:text-paper';
const smallBtnCls = 'min-h-11 rounded-md px-3 text-sm text-muted underline-offset-4 hover:text-ink hover:underline';

function Section({ title, hint, children, testId, id }: { title: string; hint?: string; children: ReactNode; testId?: string; id?: string }) {
  const hid = useId();
  return (
    <section aria-labelledby={hid} data-testid={testId} id={id} className="mt-12 first:mt-0">
      <h2 id={hid} className="text-2xl font-semibold tracking-tight text-ink">
        {title}
      </h2>
      {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Antal dage før juleaften, et minuttal ligger (0 for juleaften). */
function daysBefore(min: number): number {
  return min < 0 ? Math.ceil(-min / 1440) : 0;
}

function timeLabel(min: number, s: Text): string {
  const d = daysBefore(min);
  return d > 0 ? `${formatTime(min)} (${s.daysBefore(d)})` : formatTime(min);
}

const SAFETY_URL = 'https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/fem-raad-til-god-koekkenhygiejne';
const BIRD_URL =
  'https://www.sahealth.sa.gov.au/wps/wcm/connect/public+content/sa+health+internet/conditions/food+safety/keeping+your+food+safe/thawing+cooking+cooling+and+reheating+food';

export function Tool() {
  const { lang } = useLang();
  const s: Text = text[lang];
  const [state, setState] = useState<AppState>(() => loadState(browserStorage()));
  const dirty = useRef(false);

  // Gem først, når brugeren har ændret noget.
  useEffect(() => {
    if (dirty.current) saveState(browserStorage(), state);
  }, [state]);

  const update = (fn: (prev: AppState) => AppState) => {
    dirty.current = true;
    setState(fn);
  };

  const people = FLAGS.scaling ? state.people : undefined;
  const eatAtMin = safeParse(state.eatAt, safeParse(DEFAULT_STATE.eatAt, 1080));
  const menu = useMemo<Dish[]>(
    () => [...DISHES.filter((d) => state.selected.includes(d.id)), ...state.custom],
    [state.selected, state.custom],
  );
  const guests = useMemo(
    () => state.guests.map((g) => ({ name: g.name, arrivalMin: safeParse(g.arrival, 0) })),
    [state.guests],
  );
  const plan = useMemo(() => buildPlan({ dishes: menu, eatAtMin, guests, ...(people !== undefined ? { people } : {}) }), [menu, eatAtMin, guests, people]);

  return (
    <div>
      {isOldPlan(state) ? (
        <div role="status" data-testid="gammel-plan" className="no-print mb-8 rounded-md border-2 border-ink p-4 text-ink">
          <p>{s.oldPlan}</p>
          <button type="button" onClick={() => update((p) => ({ ...p, rules: RULES_VERSION }))} className={`${btnCls} mt-3`}>
            {s.oldPlanOk}
          </button>
        </div>
      ) : null}
      <Basics s={s} state={state} update={update} />
      <Catalog s={s} state={state} update={update} people={people} />
      <CustomDish s={s} state={state} update={update} />
      <Guests s={s} state={state} update={update} tasks={plan.tasks} />
      <Schedule s={s} tasks={plan.tasks} moves={plan.moves} eatAtMin={eatAtMin} />
      <Checklist s={s} lang={lang} state={state} update={update} />
    </div>
  );
}

type Update = (fn: (prev: AppState) => AppState) => void;

function Basics({ s, state, update }: { s: Text; state: AppState; update: Update }) {
  const id = useId();
  // Feltet har sit eget kladde-tal, så brugeren kan rydde det og skrive et nyt tal uden at det springer tilbage.
  const [eatDraft, setEatDraft] = useState(state.eatAt);
  const [peopleDraft, setPeopleDraft] = useState(String(state.people));
  return (
    <Section title={s.basics}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-eat`} className="block font-medium text-ink">
            {s.eatAt}
          </label>
          <input
            id={`${id}-eat`}
            type="time"
            value={eatDraft}
            onChange={(e) => {
              const v = e.target.value;
              setEatDraft(v);
              // Et tomt eller ufærdigt felt gemmes ikke; ved blur viser feltet igen den tid, planen bruger.
              if (safeParse(v, -1) >= 0) update((p) => ({ ...p, eatAt: v }));
            }}
            onBlur={() => setEatDraft(state.eatAt)}
            className={inputCls}
          />
        </div>
        {FLAGS.scaling ? (
          <div>
            <label htmlFor={`${id}-people`} className="block font-medium text-ink">
              {s.people}
            </label>
            <input
              id={`${id}-people`}
              type="number"
              min={1}
              max={50}
              step={1}
              value={peopleDraft}
              aria-describedby={`${id}-people-hint`}
              onChange={(e) => {
                const v = e.target.value;
                setPeopleDraft(v);
                const n = v.trim() === '' ? NaN : Number(v);
                if (Number.isInteger(n) && n >= 1 && n <= 50) update((p) => ({ ...p, people: n }));
              }}
              onBlur={() => setPeopleDraft(String(state.people))}
              className={inputCls}
            />
            <p id={`${id}-people-hint`} className="mt-1 text-sm text-muted">
              {s.peopleHint}
            </p>
          </div>
        ) : null}
      </div>
    </Section>
  );
}

function dishInfo(d: Dish, s: Text, people: number | undefined): string {
  const parts: string[] = [];
  if (d.prepMin > 0) parts.push(`${s.prep} ${d.prepMin} ${s.min}`);
  const cook = scaledCookMin(d, people);
  if (cook > 0) parts.push(`${s.cook} ${cook} ${s.min}`);
  if (d.restMin > 0) parts.push(`${s.rest} ${d.restMin} ${s.min}`);
  parts.push(d.ovenTempC === null ? s.noOven : `${d.ovenTempC} °C`);
  const amount = scaledAmount(d, people);
  const birds = birdsFor(d, people);
  if (birds && d.amount) parts.push(`${s.approx} ${s.birdAmount(birds)} ${d.amount.unit}`);
  else if (amount !== null && d.amount) parts.push(`${s.approx} ${amount.toLocaleString(s === text.da ? 'da-DK' : 'en-GB')} ${d.amount.unit}`);
  return parts.join(' · ');
}

function Catalog({ s, state, update, people }: { s: Text; state: AppState; update: Update; people: number | undefined }) {
  return (
    <Section title={s.catalog} hint={s.catalogHint} testId="katalog">
      <ul className="grid gap-2 sm:grid-cols-2">
        {DISHES.map((d) => {
          const checked = state.selected.includes(d.id);
          return (
            <li
              key={d.id}
              data-testid="katalog-ret"
              className={`rounded-md border px-3 py-2 ${checked ? 'border-ink bg-surface' : 'border-line'}`}
            >
              <label className="flex min-h-8 cursor-pointer items-center gap-3 font-medium text-ink">
                <input
                  type="checkbox"
                  className="size-5 accent-current"
                  checked={checked}
                  onChange={(e) => {
                    const on = e.target.checked;
                    update((p) => ({
                      ...p,
                      selected: on ? [...p.selected.filter((x) => x !== d.id), d.id] : p.selected.filter((x) => x !== d.id),
                    }));
                  }}
                />
                <span>{d.name}</span>
              </label>
              <p className="ml-8 text-sm text-muted tabular-nums">{dishInfo(d, s, people)}</p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

type DishError = 'errName' | 'errMinutes' | 'errZero' | 'errTemp' | 'errTooMany';

function CustomDish({ s, state, update }: { s: Text; state: AppState; update: Update }) {
  const id = useId();
  const [name, setName] = useState('');
  const [prep, setPrep] = useState('15');
  const [cook, setCook] = useState('30');
  const [rest, setRest] = useState('0');
  const [oven, setOven] = useState(false);
  const [temp, setTemp] = useState('180');
  const [error, setError] = useState<DishError | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (state.custom.length >= MAX_ITEMS) return setError('errTooMany');
    const n = name.trim();
    if (n.length === 0 || n.length > MAX_NAME) return setError('errName');
    const nums = [prep, cook, rest].map((v) => (v.trim() === '' ? NaN : Number(v)));
    if (nums.some((x) => !Number.isInteger(x) || x < 0 || x > MAX_MIN)) return setError('errMinutes');
    const [p, c, r] = nums as [number, number, number];
    if (p + c === 0) return setError('errZero');
    const t = Number(temp);
    if (oven && (temp.trim() === '' || !isValidOvenTemp(t))) return setError('errTemp');
    let dish: Dish;
    try {
      dish = createCustomDish({ name: n, prepMin: p, cookMin: c, restMin: r, ovenTempC: oven ? t : null });
    } catch {
      return setError('errMinutes');
    }
    setError(null);
    update((st) => ({ ...st, custom: [...st.custom, dish] }));
    setName('');
  };

  return (
    <Section title={s.custom} hint={s.customHint} testId="egen-ret">
      <form onSubmit={submit} noValidate className="rounded-md border border-line p-4">
        <div>
          <label htmlFor={`${id}-name`} className="block font-medium text-ink">
            {s.name}
          </label>
          <input id={`${id}-name`} type="text" value={name} maxLength={MAX_NAME + 20} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {(
            [
              ['prep', s.prepField, prep, setPrep],
              ['cook', s.cookField, cook, setCook],
              ['rest', s.restField, rest, setRest],
            ] as const
          ).map(([k, label, value, set]) => (
            <div key={k}>
              <label htmlFor={`${id}-${k}`} className="block text-sm font-medium text-ink">
                {label}
              </label>
              <input
                id={`${id}-${k}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_MIN}
                step={1}
                value={value}
                onChange={(e) => set(e.target.value)}
                className={inputCls}
              />
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:items-end">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium text-ink">
            <input type="checkbox" className="size-5" checked={oven} onChange={(e) => setOven(e.target.checked)} />
            <span>{s.usesOven}</span>
          </label>
          <div>
            <label htmlFor={`${id}-temp`} className="block text-sm font-medium text-ink">
              {s.ovenTemp}
            </label>
            <input
              id={`${id}-temp`}
              type="number"
              inputMode="numeric"
              min={50}
              max={300}
              step={5}
              value={temp}
              disabled={!oven}
              onChange={(e) => setTemp(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" className={btnCls}>
            {s.addDish}
          </button>
          <p role="alert" className="text-sm font-medium text-ink">
            {error ? s[error] : ''}
          </p>
        </div>
      </form>
      {state.custom.length > 0 ? (
        <div className="mt-4">
          <h3 className="font-medium text-ink">{s.customList}</h3>
          <ul className="mt-2 divide-y divide-line rounded-md border border-line">
            {state.custom.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-1">
                <span className="min-w-0">
                  <span className="block break-words font-medium text-ink">{d.name}</span>
                  <span className="block text-sm text-muted tabular-nums">{dishInfo(d, s, undefined)}</span>
                </span>
                <button
                  type="button"
                  aria-label={s.remove(d.name)}
                  onClick={() => update((st) => ({ ...st, custom: st.custom.filter((x) => x.id !== d.id) }))}
                  className={smallBtnCls}
                >
                  {s.removeLabel}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Section>
  );
}

function Guests({ s, state, update, tasks }: { s: Text; state: AppState; update: Update; tasks: Task[] }) {
  const id = useId();
  const [name, setName] = useState('');
  const [arrival, setArrival] = useState('15:00');
  const [error, setError] = useState<'errGuestName' | 'errGuestDup' | 'errArrival' | 'errTooMany' | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (state.guests.length >= MAX_ITEMS) return setError('errTooMany');
    const n = name.trim();
    if (n.length === 0 || n.length > MAX_NAME) return setError('errGuestName');
    if (state.guests.some((g) => guestKey(g.name) === guestKey(n))) return setError('errGuestDup');
    if (safeParse(arrival, -1) < 0) return setError('errArrival');
    setError(null);
    const gid = `g-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
    update((st) => ({ ...st, guests: [...st.guests, { id: gid, name: n, arrival }] }));
    setName('');
  };

  const count = (n: string) => tasks.filter((t) => t.assignee === n).length;

  return (
    <Section title={s.guests} hint={s.guestsHint} testId="gaester">
      <form onSubmit={submit} noValidate className="grid gap-3 rounded-md border border-line p-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
        <div>
          <label htmlFor={`${id}-name`} className="block font-medium text-ink">
            {s.guestName}
          </label>
          <input id={`${id}-name`} type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor={`${id}-arr`} className="block font-medium text-ink">
            {s.arrival}
          </label>
          <input id={`${id}-arr`} type="time" value={arrival} onChange={(e) => setArrival(e.target.value)} className={inputCls} />
        </div>
        <button type="submit" className={btnCls}>
          {s.addGuest}
        </button>
        <p role="alert" className="text-sm font-medium text-ink sm:col-span-3 empty:hidden">
          {error ? s[error] : ''}
        </p>
      </form>
      {state.guests.length === 0 ? (
        <p className="mt-3 text-muted">{s.noGuests}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-md border border-line">
          {state.guests.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 px-3 py-1">
              <span className="min-w-0">
                <span className="break-words font-medium text-ink">{g.name}</span>{' '}
                <span className="text-sm text-muted tabular-nums">
                  {s.arrives(g.arrival)} · {s.taskCount(count(g.name))}
                </span>
              </span>
              <button
                type="button"
                aria-label={s.remove(g.name)}
                onClick={() => update((st) => ({ ...st, guests: st.guests.filter((x) => x.id !== g.id) }))}
                className={smallBtnCls}
              >
                {s.removeLabel}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Schedule({
  s,
  tasks,
  moves,
  eatAtMin,
}: {
  s: Text;
  tasks: Task[];
  moves: ReturnType<typeof buildPlan>['moves'];
  eatAtMin: number;
}) {
  const [kitchen, setKitchen] = useState(false);
  const waiting = moves.filter((m) => m.waitMin > MAX_WAIT_MIN);
  const noSlot = waiting.filter((m) => !m.reheat);

  const downloadIcs = () => {
    const ics = buildIcs(tasks, {
      year: new Date().getFullYear(),
      now: new Date(),
      description: (t) => taskNote(t, tasks, s),
      summary: (t) => (t.assignee ? `${taskTitle(t, s)} (${t.assignee})` : taskTitle(t, s)),
    });
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'juleaften.ics';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Section title={s.schedule} id="tidsplan-sektion">
      {tasks.length > 0 && (FLAGS.kitchenView || FLAGS.printExport) ? (
        <div className="no-print mb-4 flex flex-wrap gap-2">
          {FLAGS.kitchenView ? (
            <button type="button" aria-pressed={kitchen} onClick={() => setKitchen((k) => !k)} className={btnCls}>
              {kitchen ? s.kitchenClose : s.kitchen}
            </button>
          ) : null}
          {FLAGS.printExport ? (
            <>
              <button type="button" onClick={() => window.print()} className={btnCls}>
                {s.print}
              </button>
              <button type="button" onClick={downloadIcs} className={btnCls}>
                {s.ics}
              </button>
            </>
          ) : null}
        </div>
      ) : null}
      {FLAGS.kitchenView && kitchen && tasks.length > 0 ? <Kitchen s={s} tasks={tasks} eatAtMin={eatAtMin} /> : null}

      <div data-print-area="">
        <h2 className="print-only hidden text-2xl font-semibold">{s.schedule}</h2>
        {tasks.length > 0 ? (
          <aside data-testid="foedevaresikkerhed" className="mb-4 rounded-md border border-line p-3 text-sm text-ink">
            {waiting.length > 0 ? (
              <div data-testid="lang-ventetid" className="mb-2 space-y-2 break-words font-semibold" role="alert">
                <p>{s.longWait(waiting.map((m) => m.dishName))}</p>
                {noSlot.length > 0 ? <p data-testid="ovnkonflikt">{s.ovenConflict(noSlot.map((m) => m.dishName))}</p> : null}
              </div>
            ) : null}
            <p>{s.foodSafety}</p>
            <a className="mt-1 inline-block underline underline-offset-2" href={SAFETY_URL}>
              {s.foodSafetyLink}
            </a>
            <p data-testid="link-adresse" className="print-url hidden">
              {SAFETY_URL}
            </p>
            {tasks.some((t) => t.birds) ? (
              <div data-testid="fugl-kilde" className="mt-1">
                <a className="inline-block underline underline-offset-2" href={BIRD_URL}>
                  {s.birdLink}
                </a>
                <p className="print-url hidden">{BIRD_URL}</p>
              </div>
            ) : null}
          </aside>
        ) : null}
        <div data-testid="tidsplan">
          {tasks.length === 0 ? (
            <p className="text-muted">{s.scheduleEmpty}</p>
          ) : (
            <ol className="divide-y divide-line rounded-md border border-line">
              {tasks.map((t) => (
                <li
                  key={t.id}
                  data-testid="opgave"
                  data-dish={t.dishName}
                  data-kind={t.kind}
                  data-start={formatTime(t.startMin)}
                  data-end={formatTime(t.endMin)}
                  data-temp={(t.kind === 'cook' || t.kind === 'reheat') && t.ovenTempC !== null ? String(t.ovenTempC) : ''}
                  data-assignee={t.assignee ?? ''}
                  className={`grid grid-cols-[7.5rem_1fr] gap-3 px-3 py-2 ${isPassive(t.kind) ? 'text-muted' : 'text-ink'}`}
                >
                  <span className="font-semibold tabular-nums">
                    {formatTime(t.startMin)}–{formatTime(t.endMin)}
                    {daysBefore(t.startMin) > 0 ? (
                      <span className="block text-xs font-normal text-muted">
                        {s.daysBefore(daysBefore(t.startMin))}
                        {daysBefore(t.endMin) !== daysBefore(t.startMin) ? ` – ${formatTime(t.endMin)}${daysBefore(t.endMin) > 0 ? ` ${s.daysBefore(daysBefore(t.endMin))}` : ''}` : ''}
                      </span>
                    ) : null}
                  </span>
                  <span className="min-w-0 break-words">
                    {taskTitle(t, s)}
                    <Note text={taskNote(t, tasks, s)} className="text-sm text-ink" />
                    <span className="block text-sm text-muted">{isPassive(t.kind) ? '' : (t.assignee ?? s.host)}</span>
                  </span>
                </li>
              ))}
              <li className="grid grid-cols-[7.5rem_1fr] gap-3 bg-surface px-3 py-2 font-semibold text-ink">
                <span className="tabular-nums">{formatTime(eatAtMin)}</span>
                <span>{s.eat}</span>
              </li>
            </ol>
          )}
        </div>
        {moves.length > 0 ? (
          <div className="mt-4">
            <h3 className="font-medium text-ink">{s.moves}</h3>
            <ul data-testid="flytninger" className="mt-2 list-disc space-y-1 pl-5 text-ink">
              {moves.map((m) => (
                <li key={m.dishId} data-testid="flytning">
                  {s.moveText(m)}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Section>
  );
}

function Note({ text: note, className }: { text: string; className: string }) {
  return note ? (
    <span data-testid="raad" className={`block ${className}`}>
      {note}
    </span>
  ) : null;
}

function nowMinutes(d: Date): number {
  const m = d.getHours() * 60 + d.getMinutes();
  // Den 23. december tæller som dagen før juleaften, og natten til den 25. som efter spisning.
  // Andre dage ligger uden for planen: før den 23. december er alt endnu ikke startet, efter den 25. er alt overstået.
  if (d.getMonth() === 11 && d.getDate() === 23) return m - 1440;
  if (d.getMonth() === 11 && d.getDate() === 24) return m;
  if (d.getMonth() === 11 && d.getDate() === 25) return m + 1440;
  return d.getMonth() === 11 && d.getDate() > 25 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
}

function clockLabel(d: Date): string {
  return formatTime(d.getHours() * 60 + d.getMinutes());
}

function Kitchen({ s, tasks, eatAtMin }: { s: Text; tasks: Task[]; eatAtMin: number }) {
  const [date, setDate] = useState(() => new Date());
  const now = nowMinutes(date);
  useEffect(() => {
    const tick = () => setDate(new Date());
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);

  const current = tasks.filter((t) => t.startMin <= now && now < t.endMin);
  const future = tasks.filter((t) => t.startMin > now);
  const nextStart = future.length > 0 ? Math.min(...future.map((t) => t.startMin)) : null;
  const next = nextStart === null ? [] : future.filter((t) => t.startMin === nextStart);
  const done = now >= eatAtMin;
  const beforeFirst = tasks.every((t) => t.startMin > now);

  const row = (t: Task) => (
    <li key={t.id} className="break-words">
      <span className="tabular-nums">{formatTime(t.startMin)}</span> {taskTitle(t, s)}
      <Note text={taskNote(t, tasks, s)} className="text-[1.25rem] font-normal text-ink" />
      {!isPassive(t.kind) ? <span className="block text-[1.25rem] text-muted">{t.assignee ?? s.host}</span> : null}
    </li>
  );

  return (
    <div aria-live="polite" className="no-print mb-6 rounded-lg border-2 border-ink bg-surface p-5">
      <p className="text-[1.5rem] tabular-nums text-muted">{Number.isFinite(now) ? timeLabel(now, s) : clockLabel(date)}</p>
      {done ? (
        <p className="mt-2 text-[3rem] font-bold leading-tight text-ink">{s.enjoy}</p>
      ) : (
        <>
          {!beforeFirst ? (
            <div className="mt-2">
              <h3 className="text-[1.25rem] font-semibold uppercase tracking-wide text-muted">{s.now}</h3>
              {current.length > 0 ? (
                <ul className="text-[2.25rem] font-bold leading-tight text-ink">{current.map(row)}</ul>
              ) : (
                <p className="text-[2rem] text-ink">{s.nothingNow}</p>
              )}
            </div>
          ) : null}
          <div className="mt-4">
            <h3 className="text-[1.25rem] font-semibold uppercase tracking-wide text-muted">{s.next}</h3>
            {next.length > 0 ? (
              <ul className="text-[2rem] font-semibold leading-tight text-ink">{next.map(row)}</ul>
            ) : (
              <p className="text-[2rem] text-ink">
                <span className="tabular-nums">{formatTime(eatAtMin)}</span> {s.eat}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Checklist({ s, lang, state, update }: { s: Text; lang: 'da' | 'en'; state: AppState; update: Update }) {
  return (
    <Section title={s.checklist} hint={s.checklistHint} testId="tjekliste">
      <ul className="grid gap-1 sm:grid-cols-2">
        {CHECKLIST.map((c) => {
          const checked = state.checked.includes(c.id);
          return (
            <li key={c.id}>
              <label className={`flex min-h-11 cursor-pointer items-center gap-3 ${checked ? 'text-muted line-through' : 'text-ink'}`}>
                <input
                  type="checkbox"
                  className="size-5"
                  checked={checked}
                  onChange={(e) => {
                    const on = e.target.checked;
                    update((p) => ({
                      ...p,
                      checked: on ? [...p.checked.filter((x) => x !== c.id), c.id] : p.checked.filter((x) => x !== c.id),
                    }));
                  }}
                />
                <span>{lang === 'da' ? c.text : c.textEn}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
