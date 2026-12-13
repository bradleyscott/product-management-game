# Table Stakes

A small playable game about the impossible job of product management, set in a
restaurant software company.

You are the PM at **Northlight**, which sells reservations, waitlists, table
maps and guest messaging to restaurant groups. **Cedar & Salt Hospitality** —
forty locations, the biggest renewal of the quarter — is coming in on Wednesday
for a demo. Marcus is selling the AI wait-time predictor as the centrepiece;
the flagship’s Friday night says the front desk needs something simpler. You have three days, five
conversations and two team-focus days to find the demo that actually earns the
renewal.

You start by choosing an avatar and a name; characters use that name in dialogue.
A first run is roughly **15–20 minutes**. Playing again keeps that character and
starts at the company brief.

![The office on desktop](docs/screenshots/office.png)

## Play it

Play the latest build at <https://play.dley.online/>, or run it locally:

```bash
npm ci
npm run dev
```

Open <http://localhost:5173>. Add `?seed=12345` to replay a specific week.
Progress autosaves in this browser after every action. Saves from earlier
builds are invalid; the restaurant sprint uses a new save key.

### Install it

Table Stakes is a progressive web app. On Android, open it in Chrome or Edge
and choose **Install app** from the menu. On iPhone or iPad, open it in Safari
and choose **Share → Add to Home Screen**. It launches without browser chrome
and keeps playing offline after the first visit. New builds appear as a reload
prompt, so an update never swaps the game out mid-run.

After the demo, **Copy result link** copies a shareable result URL. Link
previews use static pages generated at build time, so Slack and other
unfurlers can show the grade, archetype and headline without running the game.
The full score and recap load when the page is opened. Links are built from the
current origin and path, so they work on GitHub Pages, a custom domain or a
subpath deployment.

## The loop

- **Before Monday:** choose your character, then read the Northlight company
  brief and the “You are the PM” week explainer: what conversations are for,
  what a team focus is, and how both feed Wednesday’s demo.
- **Monday:** you start at your desk. Dana wants to see you at the meeting
  nook; she is the only highlighted person until the brief is done. After the
  brief, your desk is the only highlighted thing in the office. Open the
  calendar and book **2 of the 5 people** in the office. Everyone is available;
  people who asked for time are marked, but the choice is yours. Only booked
  people have a real conversation; everyone else is office chat. You also have
  **1 team focus**. The AI predictor is the CEO’s thesis; the front desk is the
  reality.
- **Tuesday:** book **2 conversations** and choose **1 team focus**. Ruth flags
  the demo data: real guest names and phone numbers cannot be shown or texted.
  That interruption competes with the demo.
- **Wednesday:** book **1 conversation**, then the demo. The room judges the
  story you chose, not the number of features you shipped.

The desk calendar is the source of truth. It lists the whole team every day,
so the choice is real. Booked people are highlighted in the order you scheduled
them. You can return to the desk and change the pending conversation at any time
before you start it; the first conversation locks slot 1. Walking to the people
is how you execute the plan, not how you find it.

Conversations reveal partial truths. Each person has a first conversation and a
follow-up. The first talk gives you their surface view; the second gives you the
sharper detail. You cannot hear everyone and follow up with everyone, so the
choice is real.

Team focus is explicit. The board shows known effort, known risk and the open
question behind each bet. The question names the person who can answer it, and
the calendar shows the same question on that person’s card. If you commit
with it still open, that person is flagged as having asked for time on
tomorrow’s calendar. You choose a focus that fills one full day — one full-day
task, two half-day tasks, or one multi-day focus. The choice is confirmed, and
you cannot switch later that day.

The demo is the end of the sprint, not a signed renewal. A good demo earns the
pilot. The retro tells you what the room believed, what you left unresolved and
what the next conversation is.

## Controls

The office is walkable, but the decisions are explicit. The desk calendar is
the source of truth; walking is how you execute the plan.

| Input                 | Action                                          |
| --------------------- | ----------------------------------------------- |
| **W A S D / click**   | Walk the office                                 |
| **Mouse wheel**       | Zoom the office scene (pointer over the office) |
| **E**                 | Talk, say hi, or open the calendar at your desk |
| Click / tap a person  | Talk or say hi                                  |
| Click / tap your desk | Open the calendar at your desk                  |
| Notebook button       | Open the notebook, beside the clock mute        |
| **1–5**               | Add someone while the calendar is open          |
| **1–5**               | Choose a dialogue option or work card           |
| **↑ / ↓**             | Move focus in a list                            |
| **Enter**             | Open, book or confirm                           |
| **Space**             | Continue or skip a transition                   |
| **Esc**               | Close the calendar, go back, or leave           |
| **C**                 | Commit the team on the work screen              |
| **M**                 | Mute or unmute all sound                        |
| **?**                 | Shortcut help                                   |

Shortcuts are shown on desktop and hidden on touch. A physical keyboard on a
tablet switches them on after the first keypress. Committing the team always
takes a second confirmation, and the confirm focuses Cancel rather than Commit.
Shortcuts never fire while typing.

On desktop, scroll over the office to zoom the scene in or out around the
cursor. Scrolling elsewhere keeps its normal page meaning, and Ctrl+wheel keeps
browser zoom. The scene zoom is temporary: it returns to the wide shot when you
move, choose an action, or the game moves the camera to a person or the board.

On desktop, the office stays in a framed stage on the left. The compact plan
sits on the right; opening the calendar or the board fills that column while
the office remains visible and walkable. The camera keeps the wide room for the
hub, then pushes in on the person or the wall board.

On mobile the plan becomes a peek bottom sheet, the calendar opens as a larger
sheet, and the office stays full-screen behind it. Tap a person to book them,
or tap the floor to walk. The auto-walk from a plan row is still available, so
walking is never required.

<img src="docs/screenshots/mobile.png" width="300" alt="The game on a phone" />

## Screens

![A conversation in the split view](docs/screenshots/dialogue.png)

![The team focus screen](docs/screenshots/work.png)

## Cast

- **Dana — CEO.** The brief, the deadline and the AI ambition. She briefs you at
  the meeting nook and stays in the office afterwards. She is office chat after
  the brief, not a calendar conversation.
- **Marcus — Sales.** Sells the live AI predictor as the demo wow. His follow-up admits he never confirmed it, and the renewal may really be about no-shows and table turns.
- **Nadia — Customer Success.** The flagship front desk is drowning.
- **Priya — Engineering.** What can actually ship by Wednesday.
- **Iris — Data.** Is the flagship representative of the group?
- **Ruth — Legal.** What a safe demo dataset requires.

Tom, the designer, is deferred for this sprint.

## What is in this build

- A **choice-first UI** built around a desk calendar: character select,
  Northlight company brief with the “You are the PM” explainer, the day’s
  conversation requests, typewriter dialogue and answers, team focus, sunset
  recap, demo framing and ending.
- **Three in-game days** with **five conversation slots** (2 / 2 / 1), a Tuesday
  legal warning, and a Wednesday demo for **Cedar & Salt Hospitality — The
  Wharf**.
- **A demo runway** in the HUD: a week clock, the current day, and the
  conversations left before the Wednesday Cedar & Salt demo.
- **A skippable arrival sequence** when the last Wednesday conversation ends:
  the title card, Dana, Marcus, the Cedar & Salt guests and the player gathering
  at the meeting table, and then the demo-framing decision.
- **A finite player avatar set and a chosen name**, used in dialogue and on the
  office name label.
- **Synthesized character voices and UI sound effects**, with a master sound
  toggle in the UI and on **M**. Audio starts after your first tap or key press,
  as mobile browsers require.
- **Streaming character dialogue**: lines type in real time; a click or tap
  reveals the full line before the options appear. After you choose, the
  character answers in the same streaming style, and that answer is the lesson
  the notebook records.
- **A walkable office** with five characters plus Dana in the meeting nook.
  After Dana’s brief, the desk calendar books two conversations from the whole
  team. Booked characters are highlighted in scheduled order; everyone else
  gives free office chat. The desk opens the calendar; the notebook button
  beside the clock opens the notebook.
  The auto-walk from a plan row is still available, and the office can be
  explored with WASD, click or tap.
- **One team focus per day**: a full-day task, two half-day tasks, one half-day task with the remaining half unused, or one multi-day focus. Effort, risk and the open question are shown. The question is the same one the calendar offers for that person; an unanswered question flags that person on tomorrow’s calendar. Until Priya has estimated it, a task reserves its upper-bound effort and will not finish in one day.
- **A desk notebook** that keeps the opening CEO brief, every fact learned in
  the order you learned it with its source and day, the current open questions,
  today’s focus, the demo assets so far and tomorrow’s requests. It is read-only
  and resets when you play again.
- **Synthetic demo data** with signed-off, safe-unsigned and pulled-story legal
  outcomes; the AI predictor can be built as a one-day demo model or left as a
  roadmap item.
- **Demo outcomes earned by choices**: the fix, the front desk story, the buyer’s real
  need, Iris’s forty-location numbers slide, the safe data and the framing all matter.
- **Autosave/resume**, desktop keyboard shortcuts, mobile tap flows, reduced
  motion, and a focus trap in the decision dialogs.
- **An installable PWA**: a web app manifest, generated service worker,
  offline app shell and icons. Result share pages stay online-only and are
  excluded from the app-shell navigation fallback.
- **A pure headless engine** and a restaurant-sprint simulator.

## Development

```bash
npm ci                # reproducible install
npm run check         # full local gate; run once before committing
npm run check:quick   # fast loop: format, lint, types and unit tests
npm run format        # write Prettier formatting
npm run format:check  # verify formatting
npm run lint          # ESLint, zero warnings
npm run lint:cache    # ESLint with a local cache for repeated runs
npm run typecheck     # TypeScript
npm test              # Vitest unit tests
npm run test:coverage # unit tests + coverage
npm run check:state   # dialogue/progress consistency checks
npm run build         # type-check + production build + share preview pages
npm run build:ci      # production build without the separate type check (CI)
npm run check:bundle  # JS/CSS raw and gzip budgets
npm run sim           # seeded simulator -> sim-report.md
npm run smoke         # browser smoke test (needs Playwright Chromium)
npm run smoke:fast    # smoke test at the reduced resolution CI uses
npm run smoke:pwa     # manifest, service worker and offline shell (preview)
npm run screenshots   # rebuild docs/screenshots from the current build
```

For the browser smoke test:

```bash
npx playwright install --only-shell chromium
npm run dev -- --host 127.0.0.1 --port 5173
SMOKE_URL=http://127.0.0.1:5173 npm run smoke:fast
```

The smoke test renders the real office scene, so it is CPU-bound on machines
without a GPU. `smoke:fast` uses the same reduced resolution as CI. To tune it
manually, set `SMOKE_VIEWPORT=1280x800` and `SMOKE_DPR=0.5`.

For the PWA smoke test, run it against a production preview: service workers
are disabled in dev.

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
SMOKE_URL=http://127.0.0.1:4173 npm run smoke:pwa
```

Regenerate the PWA icons after changing `public/favicon.svg`:

```bash
node scripts/pwa-icons.mjs
```

To test from another device, copy `vite.config.local.example.mjs` to
`vite.config.local.mjs` and add your hostname there. The local file is
gitignored, so private network names stay out of the repository.

The game is split into:

```
src/engine/     pure TypeScript, deterministic, no DOM
src/game/       three.js office, characters and auto-walk interludes
src/ui/         choice-first React screens
src/styles/     ordered stylesheets, imported in cascade order from main.tsx
src/share-page.css  styles inlined into the generated share pages
tests/          Vitest engine tests
scripts/sim.ts          seeded policies and the balance report
scripts/check-state.ts  dialogue/progress consistency checks
scripts/screenshots.mjs fresh desktop and mobile screenshots
```

## Contributing

Contributions are issue-first. Direct commits are restricted, but anyone can
open an issue. A clarification agent works with the submitter until the issue
contains enough detail for another agent to implement it. A maintainer must then
approve that exact brief before a separate implementation agent starts. PRs go
through maintainer review and revision, and only a maintainer merges.

The scaffold is dry-run by default and disabled until repository variables
enable it. See [`CONTRIBUTING.md`](CONTRIBUTING.md),
[`docs/contribution-workflow.md`](docs/contribution-workflow.md) and
[`docs/agent-operations.md`](docs/agent-operations.md).

## CI and security

GitHub Actions filters jobs by the paths a change touches, so a docs-only pull
request does not build the game or start a browser. Jobs that do not apply are
skipped with job-level conditions rather than workflow-level path filters, so
required checks still report success and never leave a pull request waiting for
a status that will not arrive. The classification lives in
[`scripts/ci/classify-changes.mjs`](scripts/ci/classify-changes.mjs); files it
does not recognise run the full application gate. The workflows run the
classifier from the base commit, so a pull request cannot choose to skip its own
checks; until the classifier exists on the base branch, every category runs.

- **CI / quality** — Prettier check, ESLint, TypeScript, Vitest and coverage for
  source, tests, scripts and tooling changes. State, build, bundle and
  balance-report steps run only when the production output or their own tooling
  changes.
- **CI / documentation** — the Prettier check for documentation and
  workflow-only changes, which otherwise skip the quality job.
- **CI / security** — a TruffleHog secret scan for every change, plus
  `npm audit --audit-level=high` and the SBOM when package files change.
- **CI / dependency-review** — blocks high-severity dependency changes on pull
  requests that change package files.
- **CI / e2e** — installs the cached Chromium headless shell and runs the
  browser smoke test only when browser-facing files change. The PWA smoke test
  reuses the quality job's build artifact.
- **CodeQL** — JavaScript/TypeScript security-and-quality analysis when code
  changes, plus the weekly schedule.
- **Dependabot** — weekly npm and GitHub Actions updates.
- **Pages** — builds and deploys the static app to GitHub Pages from `main` only
  when the deployed files change.

Game-specific checks include:

- **Bundle budgets** for the Three.js-heavy JS and CSS output.
- A browser smoke test that asserts one canvas and label layer, the scene loop
  is stopped during dialogs and running in the hub, pixel ratio stays at or
  below 1.5, the WebGL context is alive, and draw calls/triangles stay within
  budget.
- Engine invariant fuzzing across random playthroughs.
- Save round-trip, version rejection, corrupt-data and blocked-storage tests.
- Three.js lifecycle handling for context loss, resize observation and
  geometry/material/texture disposal.

See `CONTRIBUTING.md` for the repository settings that should be enabled on
GitHub (branch protection, secret scanning, push protection and required
checks). Agent-specific rules are in `AGENTS.md`; vulnerability reporting is in
`SECURITY.md`.

## Status

This is a playable first sprint, not a finished game. The restaurant scenario,
choice UI and three-day demo are implemented. The simulator is a structure check,
not a fun check: the balanced policy lands as The Closer, the PM as The Operator,
the careful policy as The Ghost, and the AI-first policies as The Visionary. A
near-perfect run can reach S. The next step is human playtesting: does the first
standup read, does the estimate delay feel fair, and can a player find the safe
route?

Northlight and Cedar & Salt are fictional.

## License

MIT. Bundled fonts are under the SIL Open Font License; see `public/fonts/`.
