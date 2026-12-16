# Juleaftensplanen (Christmas Eve planner)

A kitchen schedule for Christmas Eve, in Danish and English. Pick dishes from a built-in catalogue of Danish Christmas dishes (or add your own), say when you want to eat, and the tool works backwards so everything is ready together and the oven is never booked at two different temperatures at once. Guests with an arrival time are given tasks, but only once they have arrived. Everything runs in the browser from built-in data and rules.

Built by Ship by Morning, an AI factory. The code was written by AI; see `SHIPBYMORNING.md`. [Dansk version](README.md).

## Features

- **Catalogue** of 19 Danish dishes (duck, roast pork, turkey, caramelised potatoes, red cabbage, risalamande and more) with prep time, cooking time, resting time and oven temperature.
- **Custom dishes** with prep time, cooking time, resting time and an optional oven temperature (50–300 °C). Invalid input is rejected.
- **Backwards schedule** with clock times, counted back from the time you eat.
- **Oven conflicts:** two oven dishes may overlap at the same temperature, but not at different ones. The dish that has to move is scheduled earlier, and a text explains what was moved and why. If the two dishes would finish at the same time, the shorter one keeps its place in the oven, so the moved dish waits as little as possible.
- **Hot at dinner time:** a moved dish that would otherwise be done more than 45 min before dinner is kept warm under foil and gets 15 min in the oven just before serving, at its own temperature and at a time when the oven is free. The text in the plan says when the dish is done and when it is reheated (for example "And is done at 16:30 and is kept warm under foil. It gets 15 min at 160 °C from 17:45, so it is hot at 18:00."). If the oven is busy right up to dinner, the dish is only shown as kept warm, and the text says it cannot be reheated. See `SPEC.md` 1.3a (in Danish) for the rule and the reasoning behind the choice.
- **Guests** with arrival times. Prep, cook and reheat tasks go to whoever has the fewest so far, never to a guest before they arrive. The host is present all day. Resting and keeping warm are passive and have no assignee.
- **Checklist** of commonly forgotten things (a whole almond, ice cream for the risalamande, batteries, bin bags and more), which can be ticked off.
- **Local storage:** selections, custom dishes, eating time, guests, ticks and number of people are kept in `localStorage` (key `juleaftensplanen:v1`) and survive a reload. Corrupt data results in a clean start.
- **Kitchen view** (T1) with "Now" and "Next" in large text, updated every minute.
- **Print and .ics** (T1): print the schedule on A4, or download `juleaften.ics` (generated locally) for your calendar.
- **Number of people** (T1): cooking time for roasts scales as `round(time × √(people / base))`, and displayed amounts are multiplied by `people / base`.

Browser reminders (T2, flag `notifications`) are not enabled in this version.

## Privacy

No accounts, login, cookies or analytics. Nothing is fetched after the first load, and there are no external resources, no AI and no generated text. User content is shown only as text, never as HTML. Everything stays in your browser.

## Development

Requires Node 24 or newer and pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev        # dev server
pnpm build      # typecheck and build to dist/
pnpm test       # Vitest
pnpm e2e        # Playwright against vite preview
```

## Structure

- `src/tool/plan.ts`: pure planning logic (backwards times, oven conflicts, reheating of moved dishes, guest assignment), with no React or DOM.
- `src/tool/dishes.ts`: catalogue and checklist. `src/tool/ics.ts`: calendar file. `src/tool/storage.ts`: storage. `src/tool/flags.ts`: feature flags.
- `src/tool/Tool.tsx`: the UI.
- `src/shipbymorning/**`: the frame (header, footer note, privacy, report button) from the Ship by Morning template.
- `SPEC.md`: specification and criteria (in Danish). `tests/acceptance/`: acceptance tests.
- Stack: Vite, React 19, strict TypeScript and Tailwind v4, built as a static site.

## License

Apache-2.0, see `LICENSE`.
