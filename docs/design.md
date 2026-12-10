# Table Stakes — design notes

> **Current build:** the implemented sprint is the restaurant reservation/waitlist scenario. The retail-intelligence examples below are the original concept, kept for background.

_A small game about the impossible job of product management._

**Status:** playable vertical slice. Four in-game days, roughly 15–25 minutes
per run. Built with Vite, React, TypeScript and three.js.

> The slice now uses a **day loop**: a morning standup locks one bet and one
> soft question, the team works on the bet while the player spends a handful of
> conversation slots gathering evidence, and sunset writes tomorrow's
> shortlist. The hour language in the sections below is the original model; see
> [`day-loop.md`](day-loop.md) for the current cadence.

---

## 1. The pitch

You are the product manager at **Northlight**, a fictional retail-crime
intelligence company. It is Monday. Meridian Retail — the biggest renewal of
the quarter — is coming to Wednesday's demo. The VP wants the AI triage to
"sing". Customer Success wants three noisy accounts fixed. Design wants three
weeks to rebuild onboarding. Engineering says it will be fine, which is how
you know it will not be.

Walk the office. Read the room. Choose who gets your time. Make promises.
Discover that everyone is holding a different, partial piece of the truth.
Ship something you can stand behind.

Closest comps: **_Yes, Your Grace_** (petitioners, scarce resources, cascading
consequences) meets **_Papers, Please_** (bureaucratic pressure, moral
tradeoffs), with a Pokémon-style office you can walk around.

The target is a **public game with Auror-inspired fiction**, not an official
Auror product. The texture is real: retail loss prevention, privacy-sensitive
data, multi-tenant accounts, integrations, renewals, on-call. The names,
company and specifics are invented.

---

## 2. Design thesis

Product management is gameable because of four things, and only these four:

1. **Attention is the scarce resource.** Not money, not engineers. Every yes
   is a no, and the cost is invisible until later.
2. **Information is distributed and political.** The truth lives in other
   people's heads. Getting it costs time, and people tell you what serves them.
3. **Accountability without authority.** You move work through persuasion,
   sequencing and trust, not fiat.
4. **Delayed consequences.** Shortcuts feel great now and cost you in week six.

If the game models these, players feel product management. If it models Jira,
they feel data entry. So: no velocity charts, no realistic ticket volume, no
forty-hour week. Compress aggressively.

### The three themes, as mechanics

| Theme        | Mechanic                                                                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Focus**    | A ranked Now queue: only the top card can be worked, and pulling another card forward costs energy. A WIP limit of three adds a cost for context switching |
| **Priority** | A board where value and effort are uncertain until you talk to people                                                                                      |
| **Delivery** | Cards only move when you clear human blockers; then ship, cut or slip                                                                                      |

---

## 3. The loop

**The atom (30–90 seconds).** Walk to a person → see their mood and a tell →
pick one of 2–4 lines → learn a fact, make a promise, or spend a favour. A
conversation costs an hour. This is an _investigation_, not a flavour
dialogue tree.

**One day (4–7 minutes).** Four or five hours (three on Thursday). At the
end of the day, unresolved promises come due, energy resolves, and delayed
consequences land.

**One week (18–25 minutes).** Monday to Thursday. The demo is Wednesday at
2:30; Thursday is the morning after. That is the run.

**The meta (later).** Seeded runs, new stakeholder decks, PM archetypes,
mutators (reorg, funding freeze, competitor launch). Short runs, "one more
week".

### The four verbs

Everything else is flavour.

1. **Talk.** Buy information with time. Each character has a want, a fear, one
   piece of the truth, and a physical tell that changes with trust and stress.
2. **Commit.** Turn a request into a card. Options: _Yes_ (card), _Yes-and_
   (overcommit: short-term trust, hidden risk), _Next quarter_ (small hit),
   _No with a reason_ (neutral if the reason maps to their goal), _Delegate_
   (needs capacity).
3. **Prioritise.** Move cards between Now / Next / Later. Now holds three, and
   only the top card in Now can be worked; pulling another card to the front
   costs energy and team. Value and effort are uncertain ranges; conversations
   narrow them. You are literally buying information with time.
4. **Unblock.** A card does not progress by itself. Engineering needs a
   decision, design needs a constraint, sales needs a demo date, legal needs a
   data answer. Spend hours to clear them. This is the "PM as glue" feeling.

Then the crunch: **ship early, cut scope, or slip** — each with a different
bill.

---

## 4. Resources

Four visible meters and one hidden one.

- **Time.** Five hours a day. Walking is fast and free. Conversations and work
  cost an hour.
- **Energy.** Personal. Context switching and conflict drain it; coffee and a
  good day restore it. Low energy removes your best options, which is what
  burnout feels like.
- **Trust.** _Three_ bars, not one: **Team** (engineering + design),
  **Customer** (success + sales), **Exec**. The constituencies want
  incompatible things. This is the heart of the game.
- **Momentum.** What actually shipped.
- **Hidden: Risk.** Tech debt, privacy exposure, burnout. No bar until day two.
  It accumulates silently and cashes out as incidents, revealed through tells
  and the retro. This is the empathy engine.

---

## 5. The cast: everyone is a biased sample

The central epistemic mechanic is that **every stakeholder sees a partial
system**, and the PM is the only role whose job is to hold all of them. Nobody
is stupid. Their incentives are rational and their sample is biased.

| Character                         | Sample they see                | Bias                                   |
| --------------------------------- | ------------------------------ | -------------------------------------- |
| **Nadia — Customer Success Lead** | Her ~12 accounts               | Account-level, renewal-driven          |
| **Marcus — Sales Lead**           | The deal in front of him       | New-logo, promise-driven               |
| **Dana — VP Product**             | The board pack and the demo    | Portfolio narrative, visibility-driven |
| **Iris — Data Scientist**         | The aggregate                  | Averages that hide the weird account   |
| **Priya — Staff Engineer**        | The code and the last incident | Technical risk, change-averse          |
| **Tom — Product Designer**        | The user journey               | Craft, generalisation, ideal scope     |
| **Ruth — Privacy Counsel**        | The data and the law           | Constraint, not a slide                |

The cast is visually varied — skin tone, hair, build and presentation — and the
writing never makes identity the joke. The archetypes are about workplace
incentives and biases, not demographic shorthand.

### Nadia: the loud minority

Customer Success looks after a small number of high-value accounts. Those
accounts' problems genuinely feel like _everyone's_ problems to the person who
hears them every day. Nadia is not lying and she is not stupid. She is
extrapolating from a small, emotionally close, renewal-weighted sample.

The game models this with a hidden `breadth` value on requests:

```ts
Request {
  advocate: 'nadia'
  requestedSolution: 'retune the model to stop flagging Meridian staff'
  breadth: 0.08              // hidden: share of portfolio with the need
  loudness: 0.9             // how forcefully it is presented
  underlyingNeed: 'flags people can trust'
}
```

The player sees the advocate, the urgency and the requested solution. They do
not see breadth. They can spend an hour to find out:

- **"How many accounts is that, exactly?"** — cheap; sometimes costs a little
  trust because it feels like a challenge.
- **"Send me the specifics."** — costs an hour; reveals breadth and the
  underlying need.
- **Check the data with Iris** — costs an hour; gives the aggregate view.
- **Take it at face value** — fast; buys trust; sometimes correct, often builds
  a bespoke fix for one account.

The lesson is not "ignore Customer Success". It is **translate account truth
into portfolio truth**. The game rewards the player who listens, generalises
and closes the loop — not the one who blindly obeys or blindly dismisses.

If you dismiss Nadia too often, she does not stop caring. She stops
**escalating early**. Her trust bar is your early-warning system. Suppress the
loud voice and the problem does not disappear; it arrives later, bigger, as an
incident or a churn. Saying no protects focus but costs you signal.

### Tom: the scope ladder

Tom is a different kind of bias. He evaluates the _ideal_ solution, not the
marginal value per unit of effort. His proposals are genuine, well-argued and
seductive. His tell: he sketches the end state, never the path.

Proposals arrive as a scope ladder:

- **Approve the vision** — expensive, high ceiling, occasionally the right
  call.
- **Negotiate a demo slice** — costs an hour; often the best option.
- **Override to the minimum** — cheap now; design debt and disengagement later.
- **Time-box a spike** — costs an hour; converts uncertainty into information.
- **Defer** — protects focus; Tom stops bringing ideas.

Negotiation is the interesting verb. Framing matters:

- _"We don't have time"_ → Tom hears "craft doesn't matter" and digs in.
- _"The demo is for renewal-risk accounts. What is the smallest version that
  makes **them** trust it?"_ → collaborative; he finds the slice himself.
- _"Let's ship the trust fix first and earn the redesign next quarter"_ →
  respects the vision, defers it, keeps trust.

**Tom is sometimes right.** The single most important balance knob is
`visionIsRightRate` (~30–40%). If it is 0%, the game says "always cut scope".
If it is 100%, it says "always dream". The interesting middle is the lesson.

### The consequence that makes it sing

If the player cuts Tom's scope without negotiating, `designDebt` accumulates
and a rough-edge incident lands at the worst moment. If the player overrides
Tom repeatedly, he stops volunteering ideas, and the player loses their best
source of differentiation.

### Guidance without a railroad

The first build gave every available character the same exclamation mark. That
was true to an office and useless to a new player. The slice now uses the **desk
menu** as the desk surface:

- after Dana's brief, the desk is the only highlighted thing in the office;
- the desk menu has two actions: **Calendar** for booking conversations and
  **Notebook** for re-reading the opening CEO brief, the facts learned so far
  in order, and the current open questions;
- the calendar lists the whole team every day, with the people who asked for
  time marked but no one excluded;
- booking people lights exactly those people on the floor, in scheduled
  order: `1` is gold, `2` is teal, and everyone else is office chat;
- the desk stays editable until each pending conversation starts, so the first
  conversation can change the second;
- when the slots are done, the board (or the Wednesday demo) becomes the next
  highlighted step;
- the debrief after every conversation shows what changed and what is next.

All of it is advice, not a lock. The player can ignore the marks, book anyone
in the office, or return to the desk and change the pending conversation.
Walking is how the player executes the plan, not how they discover it.

Two other pieces of respect for the player's time:

- **Free greeting, paid conversation.** Approaching someone opens a short
  greeting with **Not now** and **Hear them out**. Not now costs nothing and
  keeps the beat available. Hear them out commits the hour: only then do
  the real prompt, options and facts appear. Leaving after that does not refund
  the hour. This stops the "open everyone, read everything, pay nothing"
  exploit while preserving the "I want to hear from Iris before I decide what
  to tell Tom" loop.
- **Autosave** writes the run to local storage after every action and when the
  tab is hidden. A phone discarding a background tab should not erase the
  week.

---

## 6. The week

**Act I — Monday: Ambiguity.** A fuzzy exec mandate. You interview customers,
engineers, design and data, and discover the real problem is not the mandate.
Players who take the brief at face value build the wrong thing.

**Act II — Tuesday: The squeeze.** Estimates slip, a big account threatens
churn, privacy flags the demo data, a key person is blocked. Interruptions
peak. Every Monday promise comes due. This is where overcommitters die.

**Act III — Wednesday: Ship or cut.** The demo. Scope negotiation, a
last-minute incident, the room.

**Act IV — Thursday: The morning after.** The demo is over. Meridian wants a
written follow-up, Legal wants the data loop closed, Priya wants to fix what
broke, and the team is running on fumes. Three hours. Protect the renewal, the
team or the next bet, then live with the retro.

Auror-flavoured beats, fictionalised: a retailer wants a report legal says you
cannot produce; a police integration hits a data-retention constraint; an exec
saw a competitor's AI feature; a customer's "small" integration is a quarter of
work. Privacy is a gameplay constraint, not a lecture.

---

## 7. What makes it fun

Five different pleasures, which the first ten minutes must deliver in order:

1. **The social read.** Catching a tell, probing, learning the real story.
   Detective pleasure. _First 90 seconds._
2. **The tradeoff click.** Saying no, cutting scope, choosing who to
   disappoint. Strategy pleasure. _Minute 5._
3. **The cascade callback.** A consequence that references something _you_ did
   twenty minutes ago. Narrative pleasure. _Minute 12._
4. **The physical toy.** Walking into a room, a card dropping onto the wall
   board, someone intercepting you in the hallway. Embodiment pleasure. _Throughout._
5. **The retro sting.** Your team tells you the truth about how you managed
   them. Emotional/empathy pleasure. _Minute 18–20._

The pacing contract: **every 60–90 seconds there is a choice, a reveal, or a
visible world change.**

### Why non-PMs will play

- It is a **social drama** with office politics and recognisable types. You do
  not need to know what a PM is to enjoy saying yes to the wrong person.
- **Human choices, low jargon.** "Do I tell sales no, or promise a date I
  cannot hit?" Tooltips teach the PM concept _after_ the decision.
- **Toy-like feedback.** The board fills, the office reacts, shipping has a
  satisfying tick, the retro stings.
- **Short runs and variety.** Seeded costs, archetype endings to collect, and
  "one more week".
- **Empathy by consequence, not lecture.** The retro traces what each person
  felt back to your actual choices: _"You changed the plan four times in week
  two. I stopped raising risks."_

---

## 8. Win, lose, and the retro

No single score. The end of the week is a **profile** plus an archetype:

- **The Synthesizer** — held the whole system, shipped the honest story.
- **The Operator** — shipped reliably; not much vision.
- **The Visionary** — bet on the dream; Wednesday had other plans.
- **The Firefighter** — saved the demo; seeded the next fire.
- **The Diplomat** — everyone likes you; nothing shipped.
- **The People Pleaser** — said yes to everyone; the bill arrived.
- **The Gambler** — a great demo on data you should not have shown.
- **The Ghost** — protected the team from the week; the week happened anyway.
- **The Survivor** — made it to the end. Mostly.

The retro is the payload. It should make players want to immediately start
again and do better. That is both the replay hook and the educational point.

---

## 9. Tone and IP guardrails

- **Sincere but funny.** The satire targets systems — roadmap theatre, exec
  whiplash, metric worship — never individuals or customers.
- **Customers stay sympathetic.** The joke is never "customers are annoying".
- **The retro is earnest.** No wink.
- **Fiction first.** Invented company and names. Use Auror's texture, not its
  confidential roadmap or real people. If this becomes an internal skin, get
  each colleague's explicit blessing before using their name or mannerisms.
- **Privacy is serious.** The game can make a joke about a demo dataset; it
  should not make light of surveillance harm. Treat the customer incident with
  care.

---

## 10. Tuning philosophy

The game is split into a **pure deterministic engine** and a **view**. three.js
never owns game state. That makes it possible to play the week 100,000 times
without a browser.

- Simulation measures **structure**: depth, tension, variety, fairness.
- Humans measure **fun**.
- The simulator's job is to ensure no human playtest is wasted on a trivial,
  unfair or broken build, and to tell you which two variants are worth an A/B.

See `docs/slice.md` for the harness, the policies and the current results.

---

## 11. Presentation notes (three.js)

- Fixed isometric/orthographic camera; the office is a glass corner on the top
  floor of an inner-city tower. Warm oak and soft furniture inside, a dense
  procedural skyline outside, and the host tower continuing below the cutaway
  edge. The city is scenery, not another room to walk to.
- Fast movement (2–4 seconds across the office); click-to-move plus WASD.
- Dialogue in a **DOM overlay**, not 3D text: crisp, accessible, easy to
  iterate. Dialogue portraits are SVG faces generated from the same actor data
  as the 3D models (skin, hair, glasses, beard, outfit), so the portrait and
  the person in the room stay in sync.
- NPCs as low-poly capsules with billboard name labels and mood bubbles.
- Heads tilt back slightly on a neck pivot and NPCs turn toward the viewer, so
  the faces read from the isometric camera instead of showing only hair.
- Diegetic but efficient: walk to the wall board to open it, _and_ `B` opens it.
  Never make the player walk to a menu.
- The day clock has a shape: window light, a wall clock, the office going quiet
  before the demo.
- Typography: **Fredoka** for the rounded game-UI chrome, labels, buttons and
  headings; **Nunito** for dialogue and body copy; **Silkscreen** only for the
  logo and grade stamp. The pixel face is a small identity accent, not the
  reading face. All are bundled locally, with no font-CDN dependency. Desktop
  type runs at a 25% larger scale than the touch layout through the
  `--type-scale` custom property, so the same screens stay readable on a
  monitor without re-tuning the phone sizes.
- Desktop: the office stays in a framed stage on the left while the people
  list, conversation or board sits in a reading column on the right. The
  orthographic camera keeps the wide room for the hub, then pushes in on the
  person or the wall board without taking the office off screen. Below the
  desktop breakpoint the existing full-screen sheet returns.
- Mobile: the camera follows the player on narrow screens, the HUD reflows,
  dialogue becomes a scrollable sheet, touch targets are at least 44px, and the
  scene labels shrink to names plus the `!` marker. The goal is legibility, not
  a shrunken desktop UI.

The three.js layer is deliberately the **last** risky thing, because it cannot
make a boring loop fun. The loop was built and simulated in text first.
