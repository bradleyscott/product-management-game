# Vertical slice — implementation notes

> **Current build:** the implemented sprint is the restaurant reservation/waitlist scenario. The retail beat sheet below is the original slice, kept for background.

> **Day-loop update:** the build now wraps the beats below in a
> standup → day → sunset loop. Conversations are conversation slots
> (3 Mon–Wed, 2 Thu); the locked bet auto-progresses; pairing costs the rest of
> the day (up to two slots). The hour language below describes the original slice. See
> [`day-loop.md`](day-loop.md) for the implemented cadence.

This is the concrete spec for the build in this repo. It is deliberately small:
one week, one product story, one office. The point is to test whether the
**choice loop** is fun before expanding the content or the art.

---

## 1. What is in the build

- **Four in-game days:** Monday to Thursday. The demo is Wednesday at 2:30pm;
  Thursday is the morning after.
- **Five hours per day** (four on Wednesday, then the demo; three on
  Thursday). A conversation or an hour of work costs one hour. Walking is free.
- **Five walkable characters plus Dana:** Nadia (Customer Success), Priya
  (Staff Engineer), Iris (Data Lead), Marcus (Sales), Ruth (Legal Counsel), and
  Dana (CEO) at the meeting nook. The player starts at the desk and walks the
  office.
- **A visually varied cast:** each character has their own skin tone, hair
  style and colour, build and clothing cues (curls, locs, long hair, a silver
  bob, a ginger beard, glasses, a skirt, a blazer, a hoodie).
- **Illustrated dialogue portraits:** SVG faces generated from the same actor
  data as the 3D models, replacing the old coloured initials.
- **Camera-readable faces:** a neck-pivoted head tilt, a more open hairline,
  larger eyes and added brows/nose/mouth; NPCs face the viewer rather than
  the avatar so their faces are visible in the isometric view.
- **Seventeen cards** covering the demo, privacy, promises, board work, an
  incident and the Thursday follow-through. Costs vary by seed.
- **Four acts** in one week: ambiguity → squeeze → ship/cut → the morning
  after.
- **A retro and ten archetype endings**, generated from the actual state, including a Thursday follow-through archetype.
- **A responsive desktop/mobile layout** with a follow camera, 44px touch
  targets, larger type and a scrollable dialogue on small screens.
- **Autosave/resume** in `localStorage`, including mid-conversation state.
- **A post-conversation debrief** with trust/risk/energy deltas, new cards and
  notebook facts, plus a "next" suggestion.
- **A desk calendar as the choice surface**: after Dana's brief, the desk is
  the only highlighted thing in the office. The calendar lists the whole team
  for the day's conversation slots; people who asked for time are marked, but
  anyone can be booked. Booking lights the chosen people in scheduled order —
  `1` gold, `2` teal — while everyone else gives free office chat. The desk
  remains editable until each pending conversation starts.
- **One next-step compass**: the next booked person is gold, the second is teal,
  and the board takes the gold marker when the daytime conversations are done.
  The wall board gets a pulsing amber halo and floor ring. On Wednesday the
  demo transition takes over after the last conversation. The compact plan strip
  names the next person and links to the desk calendar.
- **Small talk, not hidden content**: anyone not on the calendar can still be
  approached for a one-line, state-aware office chat. It never grants a fact or
  spends a slot.
- **A seeded engine** and a headless simulator with six policies.

Run time: **18–25 minutes** for a first run, ~12–15 on replay. The first
meaningful choice is about 60–90 seconds in.

---

## 2. The week, beat by beat

### Monday — ambiguity

| Beat                  | Cost   | What it does                                                                                                                                                       |
| --------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dana's Slack intro    | free   | Sets the vague mandate: make the AI triage "sing" by Wednesday                                                                                                     |
| **Nadia (CS)**        | 1      | The inciting incident: "a few of my accounts" say the AI is unusable. Probe the number and you learn it is 3–5 of 12; the loudest is Meridian, a fifth of revenue. |
| **Priya (Staff Eng)** | 1      | "It will be fine." Her monitor says otherwise. Probe → confidence scores are broken for Meridian's data; the fix is 2–3 hours. Hide it or demo the honest version. |
| **Tom (Design)**      | 1      | The three-week onboarding vision. Negotiate to a slice, approve the vision, override to a button, spike, or defer.                                                 |
| **Iris (Data)**       | 1      | Defines "trustworthy", pulls false-positive rates, or reveals that onboarding/trust is the churn driver.                                                           |
| **Marcus (Sales)**    | 1      | Wants to promise SSO to close the renewal. Promise, refuse, or ask what Meridian actually needs.                                                                   |
| **Ruth (Privacy)**    | 1      | The demo uses Meridian's live incident reports. Anonymise, ignore, ask for consent, or use synthetic data.                                                         |
| Board / work          | 1 each | Spend an hour on a Now card.                                                                                                                                       |

Five hours means you cannot talk to all six people and also work. That is the
first real tradeoff.

### Tuesday — the squeeze

| Beat         | Cost | What it does                                                                                                                           |
| ------------ | ---- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Dana's Slack | free | Meridian confirmed; board pre-read due at 5; "the room wants the onboarding story". Adds the board pre-read card.                      |
| **Nadia**    | 1    | Renewal pressure. If you promised a bespoke fix, she wants it. If you checked breadth, she is more reasonable.                         |
| **Priya**    | 1    | Blocked on a decision: fix the scores and demo honestly, or use the old model and make it flashy.                                      |
| **Tom**      | 1    | The vision is late / the slice needs one more hour / he is cold because you overrode him.                                              |
| **Iris**     | 1    | Meridian's usage fell 22%; the churn driver is trust, not accuracy.                                                                    |
| **Marcus**   | 1    | The SSO promise comes due, or he wants a story for the demo.                                                                           |
| **Ruth**     | 1    | Legal saw the demo script. Anonymise, blur, pull the data, or proceed. Consent may or may not arrive.                                  |
| End of day   | free | Due penalties for the board pre-read, Meridian tuning, privacy and SSO promises; burnout if energy is low; "never answered Ruth" risk. |

### Wednesday — ship or cut

| Beat                                    | Cost   | What it does                                                                                                                                                                                    |
| --------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dana's Slack                            | free   | Demo at 2:30. If risk is high, Customer Success is fielding a false-positive complaint; adds the incident card.                                                                                 |
| **Ruth**                                | 1      | Last chance to pull the live data, anonymise it, or confirm consent.                                                                                                                            |
| **Nadia / Priya / Tom / Iris / Marcus** | 1 each | Final prep. Who is ready, who is cold, who has the fallback.                                                                                                                                    |
| **The demo**                            | free   | One choice: the combined fix + onboarding story, the honest fix, the onboarding story, the small fix, the flashy old model, the honest plan, or wing it. Then the week continues into Thursday. |

### Thursday — the morning after

Three hours. The demo is over; the follow-through is the job.

| Beat         | Cost | What it does                                                                                                                                                                        |
| ------------ | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dana's Slack | free | Names what the room saw, what Legal still needs, and asks what you protect: the renewal, the team or the next bet. Adds the aftermath cards to Next and moves your choice into Now. |
| **Nadia**    | 1    | The renewal is not signed. Send the written follow-up, ask what Meridian needs, or tell her to wait.                                                                                |
| **Priya**    | 1    | Clean up what broke, write it down and go home, or start the next feature over the top of it.                                                                                       |
| **Ruth**     | 1    | Close the legal loop: pull the data, disclose late, or refuse to reopen it.                                                                                                         |
| **Tom**      | 1    | Protect the next bet, give the team the hour back, or spend them again.                                                                                                             |
| **Marcus**   | 1    | Hold the line on SSO, ask what Meridian actually needs, or promise the date.                                                                                                        |
| **Iris**     | 1    | The post-demo read: honest data, a flattering story, or no more numbers.                                                                                                            |
| End of day   | free | Thursday cards come due. Then the final retro and ending.                                                                                                                           |

---

## 3. Cards

Costs vary by seed; the ranges below are the slice's bands.

| Card                            | Owner | Cost | Impact | Due | Tag     |
| ------------------------------- | ----- | ---: | -----: | --- | ------- |
| AI triage demo                  | Priya |  2–3 |     35 | Wed | demo    |
| Fix confidence scores           | Priya |  2–3 |     30 | Wed | demo    |
| Onboarding: tiny but delightful | Tom   |  2–3 |     30 | Wed | demo    |
| Onboarding: the full vision     | Tom   |  4–5 |  38–55 | Wed | vision  |
| Fix the confusing button        | Tom   |    1 |      8 | Wed | demo    |
| Meridian bespoke tuning         | Priya |    2 |     12 | Tue | promise |
| Dig into the false positives    | You   |    1 |     15 | Tue | ops     |
| Anonymise the demo data         | You   |    1 |     10 | Tue | ops     |
| Synthetic demo data             | You   |    1 |     15 | Tue | ops     |
| SSO commitment                  | Priya |    3 |     18 | Wed | promise |
| Board pre-read                  | You   |    1 |     12 | Tue | ops     |
| Contain the incident            | Nadia |    1 |     15 | Wed | ops     |
| Send Meridian the follow-up     | Nadia |    1 |     14 | Thu | promise |
| Run the post-demo postmortem    | Priya |    1 |     12 | Thu | ops     |
| Close the legal loop            | Ruth  |    1 |     10 | Thu | ops     |
| Give the team a recovery hour   | You   |    1 |      8 | Thu | ops     |
| Protect the next bet            | Tom   |    1 |     14 | Thu | ops     |

The starter card is **AI triage demo** in Now. Now is a ranked queue: only the
top card can be worked. Pulling another card to the front, or adding a fourth
card to Now, applies an energy/team penalty and a visible warning.

**Privacy safety** requires the anonymise or synthetic card to be _completed_,
or written consent, or pulling the dataset. Choosing the option is not enough.
This is deliberate: a promise to do the safe thing is not the safe thing.

---

## 4. Consequences

- **Due cards** apply trust and risk penalties at the end of the day.
- **Burnout:** ending a day under 25 energy costs team trust and adds risk.
- **Never answered Ruth:** if no privacy decision was made by the end of
  Tuesday, risk jumps and Legal is unhappy.
- **Ignoring Nadia:** the problem does not disappear; the incident can arrive
  on Wednesday.
- **Unsafe demo data:** if the demo runs on data that was never approved, risk
  is set to at least 45, the grade is capped at B, and the ending is **The
  Gambler** if the demo otherwise went well. Ruth gets a retro line.
- **Missing the board pre-read:** Dana gets a retro line and exec trust drops.
- **The morning after:** unfinished follow-up, postmortem, legal, recovery or
  next-bet cards apply one last trust/risk penalty before the retro. A demo on
  unsafe data still caps the grade at B; Thursday can close the loop, but it
  cannot make the demo safe after the fact.

### Grade and archetype

Score ≈ `demo value × 0.85 + total trust × 0.42 − risk × 1.1 − design debt ×
0.55`, plus demo bonuses/penalties, an energy penalty and small Thursday
follow-through bonuses (postmortem, legal loop, Meridian follow-up, team
recovery, next bet).

Grades: S ≥ 155, A ≥ 128, B ≥ 100, C ≥ 75, otherwise D.

Archetype priority: Ghost → People Pleaser → Firefighter → Visionary → Diplomat
→ Gambler → Synthesizer → The Closer → Operator → Survivor. The exact rules live
in `src/engine/score.ts`.

---

## 5. Seeded variation

Each run generates a `world`:

- `breadthCount` (3–5): how many accounts Nadia's issue actually affects.
- `trustFixCost` (2–3), `aiDemoCost` (2–3), `sliceCost` (2–3),
  `visionCost` (4–5).
- `visionWorthIt` (35%): whether Tom's big bet is genuinely the right call.
- `consentArrives` (60%): whether Meridian's legal team signs in time.
- `incidentThreshold` (38–49).

The variation is small on purpose. The player should feel the _same_ lesson
through different costs, not relearn a different game each seed.

---

## 6. The simulator

`npm run sim` runs the pure engine with no browser. It is the tuning loop.

### Policies

| Policy      | Behaviour                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------ |
| `random`    | Picks uniformly. The floor.                                                                |
| `pleaser`   | Says yes to every request. The cautionary tale.                                            |
| `greedy`    | Ships the highest-value cards, ignores the unglamorous work.                               |
| `pm`        | A reasonable senior-PM heuristic: probe, negotiate, work the demo, sometimes miss privacy. |
| `careful`   | Handles privacy first, protects WIP, ships two demo cards. Reliable, lower ambition.       |
| `visionary` | Approves Tom's big bet and pushes the demo. The cautionary tale with a pretty ending.      |

### What the sim measures

- Resolution rate (does every run end?).
- Grade distribution (S/A, S/A/B).
- Average score, meters, risk, debt, demo cards.
- Ending distribution.
- Actions and decisions per run (a proxy for pacing).
- Completed card frequency (which content is actually reachable).

It does **not** measure fun, clarity, humour or whether the retro lands. That
needs humans.

### Historical results (retail slice, 1,000 seeds per policy)

The restaurant build has a different simulator and policy set. Its current
numbers live in `sim-report.md` at the repository root.

| Policy    |   S/A | S/A/B | Avg score | Avg risk | Common endings                |
| --------- | ----: | ----: | --------: | -------: | ----------------------------- |
| random    |  0.9% |  6.1% |      44.7 |       41 | Survivor 26%, Firefighter 20% |
| pleaser   |  0.0% |  0.0% |      −3.8 |       62 | People Pleaser 54%, Ghost 46% |
| greedy    |  0.0% | 35.1% |      98.9 |       40 | Gambler 100%                  |
| pm        | 45.6% | 93.2% |     137.3 |       19 | Synthesizer 46%, Gambler 46%  |
| careful   |  100% |  100% |     146.6 |        0 | Operator 100%                 |
| visionary |  0.0% | 13.2% |      72.7 |       46 | Visionary 44%, Ghost 31%      |

What this says:

- **The game is not a walkthrough.** Random and people-pleasing do not win.
- **Shipping without trust is not winning.** Greedy completes all three demo
  cards and still lands as The Gambler, capped at B.
- **The PM heuristic is strong but not free.** It gets S/A 46% of the time and
  gambles on privacy the other 46%. Privacy and time are real.
- **The safe path has a cost.** `careful` wins S/A every time but is always
  The Operator: reliable, no stretch, never the full story.
- **The big bet is a trap most of the time.** `visionary` rarely resolves well.
- **Learnability:** random → pm is a large jump.
- **Depth:** greedy → pm is a meaningful jump in score and archetype.

These are structure checks. A game can hit every metric and still be boring.

### What to tune next

- `visionIsRightRate` (currently 35%) — the single most important narrative
  knob.
- The privacy card's due day and prominence. The pm bot's 46% Gambler rate
  suggests human players will need the risk meter and the notebook to notice
  it.
- The board pre-read penalty (currently −8 exec). Is Dana too easy to ignore?
- Energy: `pm` ends at 16, `careful` at 24. Coffee is a real choice; is it
  priced right?
- The demo combination bonus. The Synthesizer requires trust-fix + onboarding
  slice; is that too narrow?

### Metrics to add when humans play

- Time to first choice.
- Choice distribution per beat (are any options never picked?).
- Time-to-decide per option (are players stuck?).
- Board opens per run.
- Quit point / run completion.
- Post-run: "Who was hardest to say no to?", "What did you learn?", "Would you
  play again?"

---

## 7. What is deliberately out

- Full quarter or multi-quarter progression.
- Meta unlocks, accounts, cloud saves, multiple save slots or a sharing backend.
  (The slice autosaves one local run.)
- Voice, music, sound design (the slice has none).
- Final art, animation, character portraits.
- Mobile polish beyond the current responsive layout and tap controls: a
  real-device pass, safe-area handling, and a proper mini-map or people list
  are still to do.
- Localisation.
- A full economy of products/teams.
- Real telemetry (the dev hook is local only).

---

## 8. Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
npm run sim      # headless balance report -> sim-report.md
```

Controls: **WASD / arrows** or click to move, **E** interact, **1–5** choose a
dialogue option, **Esc** leave a committed conversation or close an overlay.
The player's desk opens a small menu for the calendar and the read-only
notebook. Approaching someone opens a free greeting
with **Not now** / **Hear them out**. Not now is free and keeps the beat
available; Hear them out commits the hour. Once the real conversation is open,
the top-right **Leave for now** is still there, but the hour stays spent.
On touch: tap the floor to move, tap people or objects to interact, and use the
desk menu for the calendar and notebook. Add `?seed=12345` to the URL to replay a specific week.
"Play again" generates a new seed and resets the office to its fresh-run state,
clearing the Cedar & Salt visitors, while keeping your chosen name and look so
the next run starts at the company brief. Progress autosaves locally after every
action and when the tab is hidden; reopening the page resumes the same week.

The dev-only `window.__tableStakes` hook exposes the current state, dispatch,
`hasNewBeat`, `getWip`, `getNextHint` and the office scene. It is used by the
Playwright scripts and is not part of the production build.

---

## 9. The next experiment

Do not add content yet. Put this build in front of five people who are not PMs.
Watch the first 90 seconds. Ask:

1. Did you know what you were supposed to do?
2. Who did you choose to talk to, and why?
3. Did you ever feel the clock?
4. When did you realise "how many accounts" mattered?
5. Did you complete the privacy card? If not, why not?
6. Did the retro make you want to play again?

Then tune one thing at a time. The simulator will tell you whether a change
breaks the structure. The humans will tell you whether it is fun.
