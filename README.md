# Ship It

A small, playable game about the impossible job of product management.

You are the PM at **Northlight**, a fictional retail-crime-intelligence
company. It is Monday. The biggest renewal of the quarter is coming to
Wednesday's demo. Customer Success has three noisy accounts. Design wants three
weeks. Engineering says it will be fine. Walk the office, read the room, make
promises, and try to ship one honest thing before 4:30.

A run is **15–20 minutes**. Built with Vite, React, TypeScript and three.js.

![The Northlight office at the top of the tower](docs/screenshots/office.png)

## Play it

```bash
npm install
npm run dev
```

Open <http://localhost:5173> (or `http://localhost:5173` from another machine
on the same network). Add `?seed=12345` to replay a specific week.

Progress **autosaves in this browser** after every action, and again when the
tab is hidden. Reloading — or coming back after a phone discards the tab —
resumes the same week. To start a different week, open a different seed in the
URL; the ending also has "Run it back".

local development hostnames and `localhost` are allowed in `vite.config.ts`; add your own hostname
there if you access the game under a different name.

### Controls

| Input | Action |
|---|---|
| **WASD / arrows** or click | Walk |
| **E** | Interact with a nearby person, the board, the coffee machine, or your desk |
| **B** | Open the board |
| **N** | Open the notebook |
| **1–5** | Choose a dialogue option |
| **Esc** | Leave a committed conversation (the block stays spent), or close an overlay |

Click a person from across the room to walk over and talk to them. The wall
board, the coffee machine and your laptop are clickable too.

Approaching someone opens a **free greeting**. You can say **Not now** and walk
away for nothing — the conversation stays available. If you choose **Hear them
out**, the time block is committed: the real conversation opens, and leaving
after that does **not** refund the block. You cannot read the full problem and
its options for free.

On a phone or tablet, **tap the floor to move**, **tap a person to walk over and
talk**, and use the large **Board** and **Notebook** buttons. The camera follows
you, the dialogue and overlays use larger type, and every interactive control
is at least 44px tall.

### Reading the room

- **Yellow `!`** — the recommended next person to talk to.
- **Small amber `•`** — they have something to say, but they are not the most
  urgent lead.
- **`…`** — nothing new right now.
- **Pulsing Board button** — the next step is a card, not a conversation.
- **`NEXT` in the top briefing card** — the current best suggestion. It updates
  as the week changes. When the next step is a card, the card also shows a big
  **Open the board** button, so you never have to guess where to go.
- **The wall board glows** when it is time to work a card: a pulsing amber halo
  around the board, a floor ring where you should stand, and a `WORK HERE`
  label.
- **The board highlights the suggested card** with an amber outline and shows
  the same `NEXT` line at the top.
- **The debrief after a conversation** — shows exactly what moved (trust, risk,
  energy), any new cards or notebook facts, and what to do next.

The point is guidance without a railroad: you can ignore the suggestion, and
the other available people are still marked.

<img src="docs/screenshots/greeting.png" width="620" alt="Nadia's free greeting with Hear them out and Not now options" />

<img src="docs/screenshots/dialogue.png" width="620" alt="Nadia's illustrated portrait in the conversation panel" />

<img src="docs/screenshots/mobile.png" width="320" alt="The office on a phone" />

## What is in this build

- **Three in-game days**, five time blocks a day, and a Wednesday demo.
- **Six characters** with different wants, fears and biases: Customer Success,
  Staff Engineering, Product Design, Data Science, Sales and Privacy Counsel.
- **A visually varied cast**: different skin tones, hair styles and colours,
  body builds and presentation — curls, locs, a silver bob, a ginger beard,
  glasses, a skirt, a blazer, a hoodie. Identity is never the punchline.
- **Faces built for the camera**: heads tilt slightly back, NPCs turn toward
  the viewer, and the faces have eyes, brows, noses and mouths so they are not
  just a hair silhouette from the isometric angle.
- **Illustrated dialogue portraits** generated from the same actor data as
  the 3D models — face, hair, glasses, beard and outfit — instead of a letter
  in a coloured square.
- **A physical board** (Now / Next / Later, WIP limit of three) and a notebook
  that records what you have actually learned.
- **A tower-top office**: a glass corner on a high floor, warm oak and soft
  furniture inside, a dense inner-city skyline outside, and the host tower
  falling away below the cutaway edge.
- **Seeded variation**: costs, how broad the customer problem really is, whether
  the big design bet is worth it, and whether legal consent arrives in time.
- **Nine endings** and a retro that is generated from how you played.
- **Autosave/resume**, a post-conversation debrief, a one-lead-at-a-time hint
  system, and a free greeting/Not now gate before a conversation's time block
  is committed.
- **A pure headless engine** and a six-policy simulator for balance work.
- **Bundled game typography** — Fredoka for the rounded chrome/labels/headings,
  Nunito for dialogue and reading, Silkscreen only for the logo and grade stamp.
  No font CDN dependency; all SIL OFL, see `public/fonts/`.

A first run is 15–20 minutes. The first real choice arrives in about 90
seconds. The first "oh no" is around minute 8–10.

![The ending](docs/screenshots/ending.png)

## What it is trying to teach

Not a lecture. Four things, felt rather than explained:

1. **Attention is the scarce resource.** Every conversation is a time block.
2. **Everyone is a biased sample.** Customer Success sees twelve accounts and
   hears "everyone". Sales sees the deal. The exec sees the room. Data sees the
   average. You are the only role holding all of them.
3. **Scope is a negotiation, not a decree.** Tom's big vision is sometimes
   right. The job is to find the version that earns its cost.
4. **Consequences arrive later.** The shortcut that buys the demo is the
   incident that costs the quarter.

The retro is the point: it tells each character what your actual choices felt
like, then asks whether you want to run it back.

## Development

```bash
npm run build      # type-check + production build
npm run sim        # 500 seeded runs per policy -> sim-report.md
npm run sim -- --seeds=1000
npm run smoke      # headless full-run smoke test (needs Chromium)
```

`npm run smoke` uses `playwright-core`. On this host it points at the installed
Chromium; elsewhere, set `CHROMIUM_PATH` to a Chromium executable. It plays a
full week through the dev hook, checks that the run reaches an ending, and fails
on page errors.

The game is split into:

```
src/engine/     pure TypeScript, deterministic, no DOM
src/game/       three.js office and characters
src/ui/         React HUD, dialogue, board, notebook, ending
scripts/sim.ts  headless policies, metrics, Markdown report
docs/           concept and vertical-slice design notes
```

The simulator is deliberately structural. It measures whether choices matter,
whether a dominant strategy exists, whether every ending is reachable, and what
the skill ladder looks like. It cannot measure whether the game is funny. That
still needs people.

### Dev hook

In dev, `window.__shipit` exposes the current state, dispatch, `hasNewBeat`,
`getWip` and the office scene. It is only installed when the Vite dev server is
running; it is not part of the production build. It is used by the smoke test.

## Design notes

- [`docs/design.md`](docs/design.md) — concept, thesis, cast, tone, tuning
  philosophy.
- [`docs/slice.md`](docs/slice.md) — the implemented slice, beat sheet, card
  list, outcome rules and simulator results.
- [`sim-report.md`](sim-report.md) — the latest headless balance report.

## Status and next

This is a **vertical slice**, not a finished game. There is no audio, final art
or meta progression yet. Progress autosaves locally, but there are no cloud
saves or multiple slots. The responsive/touch pass is in, but it still needs a
real-device playtest. The current question is not "what else can we add?" but
"does the first ten minutes make someone want to play a second week?"

The next step is five human playtests, watching the first 90 seconds, then one
tuning change at a time. See `docs/slice.md` for the protocol.

Northlight is fictional. The texture is inspired by retail-crime-intelligence
product work; the people, company and specifics are invented. The game is not
affiliated with Auror.
