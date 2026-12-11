import { useRef, useState } from 'react';
import {
  getBookableActors,
  getCompletedBooked,
  getDayName,
  getDayRequests,
  getOpenQuestionForActor,
  getOpenWorkQuestionsForActor,
} from '../engine/game';
import { ACTORS } from '../engine/content';
import type { ActorId, GameState } from '../engine/types';
import { Portrait } from './Portrait';
import { StatusBar } from './StatusBar';
import { playSfx } from './audio';
import { useDialogFocus } from './useDialogFocus';
import { useSurfaceKeys } from './useSurfaceKeys';

interface Props {
  state: GameState;
  showShortcuts: boolean;
  onBook: (actors: ActorId[]) => void;
  onClose: () => void;
}

function ordinal(index: number): string {
  return index === 0 ? '1st' : index === 1 ? '2nd' : `${index + 1}th`;
}

export function DayCalendar({ state, showShortcuts, onBook, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, true);
  const completed = getCompletedBooked(state);
  const pendingStart = completed.length;
  const roster = getBookableActors(state);
  const askedForTime = new Set(getDayRequests(state));
  const options = roster.filter((actor) => !completed.includes(actor));
  const [draft, setDraft] = useState<(ActorId | null)[]>(() =>
    Array.from(
      { length: state.slotsTotal },
      (_, index) => state.booked[index] ?? null,
    ),
  );

  const pendingIndices = Array.from(
    { length: state.slotsTotal },
    (_, index) => index,
  ).filter((index) => index >= pendingStart);
  const filledPending = pendingIndices.filter((index) => draft[index]);
  const canBook = pendingIndices.every((index) => !!draft[index]);
  const slotsFree = pendingIndices.some((index) => !draft[index]);
  const available = options.filter((actor) => !draft.includes(actor));
  const isEditing = completed.length > 0;
  const title = isEditing ? 'Update the day' : 'Book conversations';

  const addRequest = (actor: ActorId) => {
    if (draft.includes(actor)) return;
    const index = pendingIndices.find((slot) => !draft[slot]);
    if (index === undefined) return;
    playSfx('select');
    setDraft((current) => {
      const next = [...current];
      next[index] = actor;
      return next;
    });
  };

  const removeSlot = (index: number) => {
    if (index < pendingStart) return;
    playSfx('select');
    setDraft((current) => {
      const next = [...current];
      next[index] = null;
      return next;
    });
  };

  const book = () => {
    if (!canBook) return;
    playSfx('confirm');
    onBook(draft as ActorId[]);
  };

  useSurfaceKeys((e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      playSfx('select');
      onClose();
      return;
    }
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= available.length) {
      e.preventDefault();
      const actor = available[n - 1];
      const index = pendingIndices.find((slot) => !draft[slot]);
      if (index === undefined || draft.includes(actor)) return;
      playSfx('select');
      setDraft((current) => {
        const next = [...current];
        next[index] = actor;
        return next;
      });
    }
  });

  const slotTimes = ['09:30', '11:30', '14:00', '16:00'];
  const weekDays = ['Mon', 'Tue', 'Wed'];

  return (
    <div className="hub-layer workbench-layer">
      <StatusBar state={state} />
      <div
        className="panel hub-panel day-calendar workbench"
        ref={panel}
        role="dialog"
        aria-label={title}
      >
        <header className="hub-head calendar-head wb-head">
          <div>
            <p className="eyebrow">{getDayName(state.day)} · bookings</p>
            <h2>
              {isEditing
                ? 'Update the day'
                : `Book ${state.slotsTotal} conversation${
                    state.slotsTotal === 1 ? '' : 's'
                  }`}
            </h2>
            <p className="panel-sub">{roster.length} people are in today.</p>
          </div>
          <button className="secondary-button calendar-close" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="wb-week" aria-label="Week">
          {weekDays.map((label, index) => {
            const day = index + 1;
            const isToday = day === state.day;
            const isPast = day < state.day;
            return (
              <div
                key={label}
                className={`wb-week-day ${isToday ? 'is-today' : ''}`}
              >
                <span>{label}</span>
                <strong>
                  {isToday
                    ? `${filledPending.length} / ${pendingIndices.length}`
                    : isPast
                      ? '✓'
                      : day === 3
                        ? '1'
                        : '2'}
                </strong>
                <em>
                  {isToday
                    ? 'Today'
                    : isPast
                      ? 'Done'
                      : day === 3
                        ? 'Demo 2:30'
                        : 'slots'}
                </em>
              </div>
            );
          })}
        </div>

        <div className="wb-agenda">
          {state.day === 1 && (
            <div className="wb-slot is-fixed">
              <time>09:00</time>
              <div className="wb-slot-main">
                <strong>Dana — the brief</strong>
                <span>Meeting nook · done</span>
              </div>
              <span className="wb-tag">Done</span>
            </div>
          )}

          {draft.map((actor, index) => {
            const done = index < pendingStart;
            return (
              <div
                key={index}
                className={`wb-slot ${done ? 'is-done' : ''} ${
                  actor && !done ? 'is-booked' : ''
                }`}
              >
                <time>{slotTimes[index] ?? ''}</time>
                <div className="wb-slot-main">
                  {actor ? (
                    <span className="wb-booked">
                      <span className="wb-avatar">
                        <Portrait actor={actor} />
                      </span>
                      <span>
                        <strong>{ACTORS[actor].name}</strong>
                        <span>
                          {ACTORS[actor].role} · {ACTORS[actor].home} ·{' '}
                          {ordinal(index)} conversation
                        </span>
                      </span>
                    </span>
                  ) : (
                    <span className="wb-empty">
                      <strong>Open slot</strong>
                    </span>
                  )}
                </div>
                {actor && !done && (
                  <button
                    className="wb-slot-remove"
                    onClick={() => removeSlot(index)}
                  >
                    Remove
                  </button>
                )}
                {done && <span className="wb-tag">Heard</span>}
              </div>
            );
          })}

          <div className="wb-slot is-locked">
            <time>{state.day === 3 ? '14:30' : '16:30'}</time>
            <div className="wb-slot-main">
              <strong>
                {state.day === 3
                  ? 'Cedar & Salt demo'
                  : 'Team focus — the board'}
              </strong>
              <span>
                {state.day === 3
                  ? 'The Wharf · after the conversation'
                  : 'After the conversations'}
              </span>
            </div>
            <span className="wb-tag">Locked</span>
          </div>
        </div>

        <section className="wb-team">
          <div className="wb-team-head">
            <div>
              <p className="eyebrow">The team</p>
              <h3>Who gets a slot?</h3>
            </div>
          </div>

          <div className="wb-people">
            {available.map((actor, index) => {
              const openQuestions = getOpenWorkQuestionsForActor(state, actor);
              const fallbackOpen =
                openQuestions.length > 0
                  ? ''
                  : getOpenQuestionForActor(state, actor);
              const question = openQuestions[0] ?? fallbackOpen;
              const moreQuestions =
                openQuestions.length > 1
                  ? ` +${openQuestions.length - 1} more`
                  : '';
              const followUp = (state.talked[actor] ?? 0) > 0;
              const asked = askedForTime.has(actor);
              return (
                <button
                  key={actor}
                  className="wb-person"
                  disabled={!slotsFree}
                  onClick={() => addRequest(actor)}
                  title={`${ACTORS[actor].name} — ${ACTORS[actor].focus}`}
                >
                  {showShortcuts && (
                    <span className="wb-person-key">{index + 1}</span>
                  )}
                  <span className="wb-avatar">
                    <Portrait actor={actor} />
                  </span>
                  <span className="wb-person-main">
                    <strong>
                      {ACTORS[actor].name}
                      <em>{ACTORS[actor].role}</em>
                    </strong>
                    <span className="wb-person-focus">
                      {ACTORS[actor].focus}
                    </span>
                    {question && (
                      <span className="wb-person-open">
                        Open: {question}
                        {moreQuestions}
                      </span>
                    )}
                    <span className="wb-person-meta">
                      {ACTORS[actor].home}
                      {followUp ? ' · Follow-up' : ' · First conversation'}
                      {asked ? ' · Asked for time' : ''}
                    </span>
                  </span>
                  <span className="wb-person-add">
                    {slotsFree ? 'Book' : 'Full'}
                  </span>
                </button>
              );
            })}
          </div>

          {available.length === 0 ? (
            <p className="wb-note">
              Everyone available is already booked. Remove a pending person to
              change the plan.
            </p>
          ) : (
            !slotsFree && (
              <p className="wb-note">
                The slots are full. Remove a pending person to swap them out.
              </p>
            )
          )}
        </section>

        <footer className="wb-foot calendar-actions">
          <span className="wb-hint">The first conversation locks slot 1.</span>
          <div className="calendar-buttons">
            <button
              className="primary-button"
              onClick={book}
              disabled={!canBook}
            >
              {isEditing ? 'Update booking' : 'Confirm booking'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
