# Table Stakes — the day loop

> **Current build:** the day-loop mechanics are implemented with the restaurant reservation/waitlist scenario. The retail examples below illustrate the loop, not the current content.

_Proposal for replacing the hour economy with a standup → day → sunset rhythm._

**Status:** the day loop is implemented in the slice, but the current build uses
a **desk calendar** as the morning ritual instead of the standup described
below. The shipped tuning is 2 conversations on Monday and Tuesday and 1 on
Wednesday; the calendar offers one more request than the player has slots. An
open question on the committed work becomes a guaranteed request the next time
the calendar opens, so the question the board leaves open is the next day’s
lead. The standup sections remain the design rationale for the day loop, not a
description of the current screen.

---

## 1. Why the current slice feels unstructured

The current build has **one clock and two activities that compete for it**:

- a conversation costs an hour;
- working a card costs an hour;
- the board and the office are therefore two interfaces to the same budget, not two parts of one job.

That creates three specific problems.

1. **The day has no shape.** `9:00`, `10:00`, `11:00` are labels on a budget, not a narrative. The player knows how many hours are left, but not what part of the day they are in or what the day is _for_.
2. **The board is a separate optimisation game.** You can read the whole board for free, then discover the conversation you needed was the one you skipped. Prioritisation is a guess made before the information arrives.
3. **Conversations and work are the same currency.** Saying "I need to talk to Ruth" and "I need to finish the privacy card" are both "spend an hour," so neither feels like the PM's actual job: deciding what the team does, then clearing the path.

What is missing is a **ritual that turns information into a decision**, and a **consequence that closes the day**. The board should be where you commit. The office should be where you find out whether the commitment was right. Right now both are "spend an hour."

### How this maps to the existing thesis

| Design thesis                    | Current mechanic            | Day-loop mechanic                                    |
| -------------------------------- | --------------------------- | ---------------------------------------------------- |
| Attention is scarce              | 5 hours a day               | 3–4 conversations a day                              |
| Information is distributed       | conversations reveal facts  | the day answers a chosen question                    |
| Accountability without authority | work a card                 | lock a bet, pair with the owner, clear blockers      |
| Delayed consequences             | due penalties at end of day | sunset resolves the bet, retro remembers the audible |

The day loop does not replace the thesis. It makes the thesis legible.

---

## 2. The revised loop in one sentence

**Every morning you lock one bet and one question; every day you spend a handful of conversations answering the question and unblocking the bet; every sunset the bet resolves, the question is marked answered or carried, and tomorrow's shortlist is written in the light of what you learned.**

- **The bet** is the work.
- **The question** is the learning.
- **The shortlist** is the day's real output.

The PM does not do the work. The PM decides what work exists, what it costs, and what would change their mind.

---

## 3. The day state machine

```
SUNRISE → STANDUP → DAY → SUNSET → RECAP → NIGHT → SUNRISE
                      ↘ (Wednesday) DEMO → SUNSET
                      ↘ (Thursday) SUNSET → RETRO
```

- `sunrise` — 1.5–2.5s lighting transition. No input.
- `standup` — the board ritual. Must lock a bet and a question.
- `day` — 3–4 conversation slots. The board is read-only except for one "call an audible."
- `sunset` — 2–3s lighting transition. The locked card resolves, due cards penalise, energy resolves.
- `recap` — the day's paper: what shipped, what you learned, what is due, tomorrow's shortlist, one team line.
- `night` — 1s fade plus a day title.
- `demo` — Wednesday's climax, triggered by the last conversation or "End the day"; the demo choice resolves, then sunset.
- `ended` — Thursday's sunset becomes the retro.

State sketch:

```ts
type DayPhase =
  | 'sunrise'
  | 'standup'
  | 'day'
  | 'sunset'
  | 'recap'
  | 'night'
  | 'demo'
  | 'ended';

interface GameState {
  day: number; // 1..4
  phase: DayPhase;
  slotsLeft: number; // conversations left today
  lockedCardId: string | null; // the bet
  activeQuestionId: string | null;
  pairedToday: boolean; // one "pair on the bet" per day
  audibleDay: number; // 0 until used; one per day
  answeredQuestions: string[];
  // existing meters, cards, facts, flags...
}
```

The engine gates actions by phase. The scene derives light from `day + phase + slotsUsed`. The day is now first-class state, not an inference from `block`.

---

## 4. Morning standup

The standup is a short, physical ritual at the wall board. It opens automatically at sunrise and can be reopened with **B**. It cannot be closed without locking.

It has four parts.

1. **The day.** `TUESDAY · 2 days to the demo · 4 conversations before sunset`.
2. **The shortlist.** Up to three ranked candidates. Each shows owner, due day, focus cost, confidence, blockers and evidence lines. The top card is pre-selected by the hint system; the player can reorder or park cards.
3. **The question.** Two or three open questions. Each shows who can answer it and which cards it informs. The suggested question is pre-selected.
4. **The room.** Two or three team lines from the people who matter today, with portraits. Both flavour and evidence:
   - Priya: "If the fix is the bet, I can finish it today."
   - Ruth: "The demo data still isn't cleared."
   - Tom: "One more day and the slice is real."
   - Dana: "The room wants a story, not a status update."

The commit button says **"Lock in [card] · ask [question]"**. The card drops into the Today slot on the physical board; the question becomes a sticky note above it. This is the most important click of the day.

The first standup (Monday) is deliberately trivial: one card, one obvious question. It teaches the ritual in fifteen seconds. The second standup is the first real prioritisation.

---

## 5. The day

The day is for people, not tickets.

- **3 conversation slots** (2 on Thursday). A conversation costs one slot. The free greeting stays; **Hear them out** spends the slot.
- **The locked card is being worked on by the team.** It gains one focus at sunset automatically. The player does not click "work an hour." If the card is blocked, it does not progress.
- **Pairing.** When you talk to the owner or a blocker of the locked card, one option can be "Spend the afternoon on it together." That adds one focus (once per day) and usually clears a blocker. It costs the conversation you would have spent on intelligence. This is the PM-as-glue verb.
- **The question is the compass.** Conversations that answer it are marked with a small `?`, and the debrief says "Question answered." Answering it does not end the day; it changes what tomorrow's shortlist looks like.
- **The board is read-only.** You can open it to check Today, the shortlist and the question. The only editable action is **Call an audible** (once per day, after the first conversation): change today's bet. It costs team and energy, gives the old card nothing, and is remembered by the retro. This is the "changing the plan" failure mode made mechanical.
- **End the day** is always available from the HUD after the first conversation. It forfeits unused slots. There is no busywork: if there is nothing worth learning, go home.

Time is expressed as conversations, not hours:

- "4 conversations before sunset"
- "Conversation 2 of 4"
- The sun marker moves one notch per conversation; the light warms a little each time.

---

## 6. Sunset, recap, sunrise

This is the punctuation the current build lacks.

### Sunset (2–3s)

The sky lerps from blue to amber to rose. The directional light drops and warms; the office lamps come up; the city windows light. The HUD fades. A single word appears: **SUNSET**.

The locked card resolves on the board: a stamp and a sound-less beat. If it ships, it gets a `SHIPPED` stamp. If it stalls, a `STALLED` stamp and a one-line reason.

### Recap

A paper card, not a dashboard:

```
TUESDAY
TODAY'S BET       Fix confidence scores        SHIPPED
TODAY'S QUESTION  Is the demo actually ready?  ANSWERED: no — Meridian's format breaks the scores
WHAT CHANGED      Team +4 · Customer +2 · Risk −5 · Energy −9
DUE TOMORROW      Anonymise the demo data · Board pre-read
TOMORROW'S SHORTLIST
  1. Anonymise the demo data   HIGH   due Wed   Ruth
  2. Onboarding slice          MED    0/2       Tom
  3. Board pre-read            MED    due Tue   You
TEAM              Priya: "Good day. Don't spend it all again tomorrow."
```

The shortlist is the point. The player should leave the recap thinking about tomorrow, not about the number they just earned.

### Night (1s)

Fade to near-black, the city still lit. A title: `TUESDAY → WEDNESDAY`.

### Sunrise (2s)

The sky brightens from rose to blue, lamps off, long shadows shorten. The standup opens. No click required; the day starts.

The first sunset is full length. Later ones are faster, and a hold-to-skip is available after the first run.

---

## 7. The board, reframed

Replace **Now / Next / Later** with:

| Column        | Holds                                      | Editable                        |
| ------------- | ------------------------------------------ | ------------------------------- |
| **TODAY**     | exactly one locked bet                     | only via the once-a-day audible |
| **SHORTLIST** | up to three ranked candidates for tomorrow | at standup                      |
| **BACKLOG**   | promises, ops, someday work                | at standup                      |

Plus a **QUESTION** sticky note at the top: today's question, who can answer it, and what it informs.

Why this is better:

- The board answers "what are we doing today?" in one glance.
- The shortlist answers "what are we deciding tomorrow?" — the actual daily output.
- The backlog is where "identifying backlog items" lives, but it is not a second WIP queue.
- The WIP limit becomes the shortlist limit: you can only hold three serious candidates for tomorrow. The team can only hold one bet today.
- The evidence line on each card (`Nadia: 3 of 12 accounts · Priya: scores broken`) is the visible bridge from conversations to prioritisation.

Card view gains:

- `TODAY` or a rank badge.
- `Focus 2 days` instead of `2 hours`.
- `Confidence: low / med / high` and a value range (`+8–15`) until evidence narrows it.
- `Blocked by: Priya's fix` when relevant.
- `Evidence:` one line per fact, with the speaker's name.
- `Due: Tue sunset`.

---

## 8. Conversations → evidence → tomorrow

Every beat should do at least one of these:

1. **Answer the question.** Grant the fact, mark the question answered, reveal the next shortlist.
2. **Unblock the bet.** Clear a blocker or add a focus day via pairing.
3. **Create a candidate.** Add a card to the shortlist or backlog with a due day.
4. **Make a promise.** Add a promise card and a due day.
5. **Change a meter or risk.** The human consequence.

The debrief after a conversation becomes:

```
QUESTION ANSWERED   How many accounts? → 3 of 12
BOARD               Trust fix unblocked
SHORTLIST           + Anonymise the demo data (due Wed)
NEXT                Talk to Ruth before you lock tomorrow
```

This is the moment the two systems become one.

The notebook becomes **What we know**:

- facts grouped by person and by card,
- open questions with the person who can answer them,
- promises and their due days.

---

## 9. Resources and costs

- **Conversations** replace hours. 3 on Monday to Wednesday, 2 on Thursday. Walking, greetings and the board are free.
- **Focus** replaces hours on cards. A card costs 1–3 focus days. The locked card gets 1/day; pairing can add 1 once/day, at the cost of the rest of the day (up to 2 conversations). A 1-cost card ships in a day; a 3-cost vision eats most of the week. This is the scope ladder made physical.
- **Energy** is drained by conflict, pairing and audibles, not by clicking work. Coffee is a free once-a-day ritual (+15) or a conversation-costing scene; start free and tune. End the day under 25 → burnout.
- **Trust** and **risk** are unchanged, but their changes are reported at sunset, not after every hour.
- **Due days** are explicit: "due Tue sunset." The recap lists tomorrow's dues. Promises made today are due on a named day.

---

## 10. A worked Tuesday

- **Sunrise.** The office warms up. Standup opens.
- **Standup.** Shortlist: Fix confidence scores (2 focus, Priya), Anonymise demo data (1, you, due Wed), Onboarding slice (2, Tom). Question: "Is the demo actually ready?" (Priya). Priya: "If it's the bet, I can finish it today." Ruth: "The data still isn't safe." You lock the fix and the question.
- **Day (4 conversations).** You pair with Priya (fix ships, blocker cleared). You talk to Nadia (Meridian's renewal is wobbling; shortlist gains "Send Meridian the follow-up"). You talk to Ruth (consent is unlikely; the privacy card is now urgent). You skip Iris. Three conversations used; you end the day early.
- **Sunset.** The sky turns gold. The fix gets its SHIPPED stamp. The privacy card is due tomorrow; the follow-up is due Thursday. Recap: shortlist = [Anonymise data, Onboarding slice, Meridian follow-up]. Team: Priya, relieved.
- **Night → sunrise.** Wednesday's standup opens. The demo is tonight. You lock privacy, ask "Will consent arrive?", and the day is already tense.

That is a day with one big commitment, four human choices, a clear output, and a clean ending.

---

## 11. The week

- **Monday — ambiguity.** Standup teaches the ritual with the obvious bet. The day is discovery: Nadia, Priya, Tom, Ruth. Sunset: the demo is 1/2; the shortlist is already richer than the mandate.
- **Tuesday — the squeeze.** The first real standup. The shortlist is longer than the day. Privacy, the pre-read and the demo all pull. The audible is tempting. Sunset: promises come due.
- **Wednesday — ship or cut.** Standup is compressed. The day builds to the demo; the sky is already gold by the last conversation. The demo is the sunset event, not a separate screen. The recap is the room's reaction.
- **Thursday — the morning after.** A quieter sunrise. Two conversations. The final sunset is the retro. The last light on the office, then the team tells you the truth.

---

## 12. Presentation

- **HUD.** A sun arc with four ticks: STANDUP · MORNING · AFTERNOON · SUNSET. The sun marker advances one notch per conversation. The primary line is `TUESDAY · 3 conversations before sunset`; the clock time is gone or demoted.
- **TODAY strip.** `TODAY: Fix confidence scores` with a progress pip and the active question underneath. This is the thing the player should always be able to answer.
- **Lighting.** The sky, key light, fill, fog and exposure interpolate by phase and slots. Morning is cool and bright; afternoon is warm; sunset is amber and long-shadowed; night is dark with city lights; sunrise is rose then blue. The wall clock can stay as set dressing; it is not the mechanic.
- **The physical board.** A single card in TODAY, a sticky note with the question, up to three shortlist cards. When you lock, the card visibly drops/pins. At sunset it gets a stamp. This is the toy.
- **NPC staging (optional phase 2).** At standup, people face the board; during the day they are at their desks; at sunset they drift toward the exit or the window. A cheap version is just the lighting and labels. The emotional version is people leaving.
- **Mobile.** The standup becomes a vertical sheet: Today slot, shortlist, question, team lines. The sun arc shrinks to a progress bar. The recap is a scrollable card.

---

## 13. Engine, saves and sim

- Add `phase`, `slotsLeft`, `lockedCardId`, `activeQuestionId`, `pairedToday`, `audibleDay`, `answeredQuestions`. Replace `block` as the primary clock with slots; keep a derived `dayProgress` for light.
- Actions: `lockIn(cardId, questionId)`, `audible(cardId)`, `endDay`, `spendConversation` (implicit in talk), `advancePhase`. Remove `work`; `prioritize`/`moveCard` become standup-only.
- `endDay` becomes `resolveSunset`: advance the locked card, apply due penalties, resolve energy, compute the recap, set phase `recap`.
- `startDemo` becomes the Wednesday `day → demo` transition; `beginThursday` becomes the sunrise after the demo; `finishWeek` becomes the Thursday sunset.
- Save migration: add a `version`; old saves with `block` and `now/next/later` either migrate to `shortlist/backlog` and a standup state, or are invalidated with a "this week's save is from the old build" note. Recommend invalidating for the prototype, migrating for the release.
- Sim: update policies to `lock (card, question) → conversations → sunset`. Add metrics: bet diversity, audible rate, questions answered, shortlist quality, ending distribution, and "did the player ship the bet?" The balance targets stay the same: no dominant strategy, `careful` not always best, `visionary` sometimes right, `pm` strong but not free.

---

## 14. Risks and tuning

- **Passivity.** Automatic work can feel like the game plays itself. Mitigate with pairing, blockers, the audible, and the demo choice. The player's job is decision, unblocking and communication, which is the thesis.
- **Standup fatigue.** Four standups can become a chore. Keep them 15–20 seconds; pre-select the top card and question; make the first one a tutorial and later ones fast. Vary the team lines.
- **Sunset fatigue.** The first sunset is a moment; the fourth is a wait. Make later ones shorter and skippable.
- **Difficulty.** Removing the hour cost of work makes the game easier. Retune card focus costs, slots, due penalties and demo requirements with the sim. Watch for "always pair" being dominant.
- **Content rewrite.** Every "hour" line, every card cost, and every hint needs new language. Budget for it; it is not a UI-only change.
- **Information overload.** The standup adds a question, evidence and confidence. Introduce them one at a time: Monday = bet only; Tuesday = question; Wednesday = confidence and blockers. Or keep the first standup minimal and let the UI accrete.
- **The question as a railroad.** The suggested question should be advice, not a lock. The player can pick any open question, and can still learn anything. The active question is a compass, not a gate.

---

## 15. Suggested first slice

**Phase 0 — the day loop, no new content (3–5 days).**

1. Add `phase`, `slotsLeft`, `lockedCardId`, `activeQuestionId`.
2. Standup overlay: one card, one question, "Lock in."
3. Replace `work` with sunset auto-progress; conversations spend slots.
4. Sunset/recap/sunrise overlays with a basic lighting lerp.
5. Keep the existing beats, cards and effects; rewrite the "hour" copy.
6. Playtest the first ten minutes. Does the day read? Does the standup feel like a decision?

**Phase 1 — the board and the bridge (3–5 days).**

Today/Shortlist/Backlog, evidence lines, blockers, audible, standup team lines, debrief question/board changes, hint rewrite.

**Phase 2 — the texture (3–5 days).**

Open questions, value ranges/confidence, notebook links, NPC staging, richer sunset/sunrise, mobile polish.

**Phase 3 — balance.**

Sim policies, tuning, five human playtests.

---

## 16. Open questions

- Is the day's output a **shortlist** (ranked candidates) or a **single next bet**? I recommend a ranked shortlist of up to three, because the standup is where the player chooses.
- Should the active question be a hard commitment or a soft focus? I recommend soft: it guides the hint and the debrief, but any fact can answer any question.
- Does the audible belong in the day, or only at the standup? I recommend once per day, after the first conversation, with a visible team cost. It is the best expression of "changing the plan has a price."
- Should coffee cost a conversation? Start free once a day; if energy is too easy, make it a scene.
- Do we keep the demo as a separate choice screen, or make it a conversation-like scene in the room? I recommend the latter eventually; for Phase 0, keep the existing demo screen but trigger it at sunset.
