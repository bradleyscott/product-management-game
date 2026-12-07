import { useEffect, useRef, useState } from 'react';
import {
  getBusyActors,
  getCompletedBooked,
  getDayName,
  getDayRequests,
  getKnownForActor,
  getOpenQuestionForActor,
  getOpenWorkQuestionsForActor,
  getSuggestedPlan,
} from '../engine/game';
import { ACTORS } from '../engine/content';
import type { ActorId, GameState } from '../engine/types';
import { Portrait } from './Portrait';
import { StatusBar } from './StatusBar';
import { playSfx } from './audio';
import { useDialogFocus } from './useDialogFocus';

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
  const allRequests = getDayRequests(state);
  const requests = allRequests.filter((actor) => !completed.includes(actor));
  const suggested = getSuggestedPlan(state);
  const suggestedSet = new Set(suggested);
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
  const available = requests.filter((actor) => !draft.includes(actor));
  const busy = getBusyActors(state);
  const isEditing = completed.length > 0;
  const title = isEditing ? 'Update the schedule' : 'Today’s conversations';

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

  const bookSuggested = () => {
    playSfx('select');
    setDraft((current) => {
      const next = [...current];
      const pool = suggested.filter((actor) => !next.includes(actor));
      let cursor = 0;
      for (const index of pendingIndices) {
        if (next[index]) continue;
        const actor = pool[cursor];
        if (!actor) break;
        next[index] = actor;
        cursor += 1;
      }
      return next;
    });
  };

  const book = () => {
    if (!canBook) return;
    playSfx('confirm');
    onBook(draft as ActorId[]);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          e.ctrlKey ||
          e.metaKey ||
          e.altKey)
      ) {
        return;
      }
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
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [available, draft, onClose, pendingIndices]);

  return (
    <div className="hub-layer">
      <StatusBar state={state} />
      <div
        className="panel hub-panel day-calendar"
        ref={panel}
        role="dialog"
        aria-label={title}
      >
        <header className="hub-head calendar-head">
          <div>
            <div className="eyebrow">
              {getDayName(state.day).toUpperCase()} · CALENDAR
            </div>
            <h2>{title}</h2>
            <p className="panel-sub">
              You have {state.slotsTotal}{' '}
              {state.slotsTotal === 1 ? 'conversation' : 'conversations'}.{' '}
              {allRequests.length} people asked for time.
            </p>
          </div>
          <button className="secondary-button calendar-close" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="calendar-page">
          {state.day === 1 && (
            <div className="calendar-fixed is-done">
              <span className="calendar-fixed-dot" />
              <span>
                <strong>Dana — CEO brief</strong>
                <em>Meeting nook · done</em>
              </span>
              <span className="calendar-fixed-tag">✓</span>
            </div>
          )}

          <div className="calendar-slots">
            {draft.map((actor, index) => {
              const done = index < pendingStart;
              return (
                <div
                  key={index}
                  className={`calendar-slot ${done ? 'is-done' : ''} ${
                    actor && !done ? 'is-filled' : ''
                  }`}
                >
                  <span className="calendar-slot-order">
                    {done ? '✓' : index + 1}
                  </span>
                  {actor ? (
                    <>
                      <span className="calendar-avatar">
                        <Portrait actor={actor} />
                      </span>
                      <span className="calendar-slot-body">
                        <strong>{ACTORS[actor].name}</strong>
                        <em>
                          {ACTORS[actor].home} · {ordinal(index)} conversation
                        </em>
                      </span>
                      {done ? (
                        <span className="calendar-slot-status">Heard</span>
                      ) : (
                        <button
                          className="calendar-slot-remove"
                          onClick={() => removeSlot(index)}
                        >
                          Remove
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="calendar-slot-empty">
                      <strong>Open slot</strong>
                      <em>Add someone from the requests below.</em>
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="calendar-fixed is-locked">
            <span className="calendar-fixed-dot" />
            <span>
              <strong>
                {state.day === 3
                  ? 'Cedar & Salt demo'
                  : 'Team focus — the board'}
              </strong>
              <em>
                {state.day === 3
                  ? '2:30 · after the conversation'
                  : 'After the conversations'}
              </em>
            </span>
            <span className="calendar-fixed-tag">Locked</span>
          </div>
        </div>

        <section className="calendar-requests-wrap">
          <div className="calendar-section-head">
            <div>
              <div className="eyebrow">ASKED FOR TIME</div>
              <h3>Who gets a slot?</h3>
            </div>
            <span className="calendar-counter">
              {filledPending.length}/{pendingIndices.length} booked
            </span>
          </div>
          <div className="calendar-requests">
            {available.map((actor, index) => {
              const known = getKnownForActor(state, actor);
              const openQuestions = getOpenWorkQuestionsForActor(state, actor);
              const fallbackOpen =
                openQuestions.length > 0
                  ? ''
                  : getOpenQuestionForActor(state, actor);
              const followUp = (state.talked[actor] ?? 0) > 0;
              return (
                <button
                  key={actor}
                  className={`calendar-request ${
                    suggestedSet.has(actor) ? 'is-suggested' : ''
                  }`}
                  disabled={!slotsFree}
                  onClick={() => addRequest(actor)}
                  title={`${ACTORS[actor].name} — ${ACTORS[actor].focus}`}
                >
                  <span className="calendar-avatar">
                    <Portrait actor={actor} />
                  </span>
                  <span className="calendar-request-body">
                    <strong>
                      {showShortcuts && (
                        <span className="calendar-request-key">
                          {index + 1}
                        </span>
                      )}
                      {ACTORS[actor].name}
                      <em>{ACTORS[actor].role}</em>
                    </strong>
                    <span className="calendar-request-ask">
                      {ACTORS[actor].focus}
                    </span>
                    <span className="calendar-request-meta">
                      {ACTORS[actor].home} ·{' '}
                      {followUp ? 'Follow-up' : 'First conversation'}
                    </span>
                    {openQuestions.length > 0 ? (
                      <span className="calendar-request-open">
                        {openQuestions.map((question) => (
                          <span key={question}>Open: {question}</span>
                        ))}
                      </span>
                    ) : fallbackOpen ? (
                      <span className="calendar-request-open">
                        Open: {fallbackOpen}
                      </span>
                    ) : null}
                    {known && (
                      <span className="calendar-request-known">
                        Known: {known}
                      </span>
                    )}
                    {suggestedSet.has(actor) && (
                      <span className="calendar-suggested">Suggested</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          {available.length === 0 ? (
            <p className="calendar-note">
              Everyone available is already on the calendar. Remove a pending
              slot to change the plan.
            </p>
          ) : (
            !slotsFree && (
              <p className="calendar-note">
                Both slots are full. Remove a pending person to swap them out.
              </p>
            )
          )}
        </section>

        <div className="calendar-also">
          <div className="calendar-also-head">
            <span>Also in the office</span>
            <em>Not on today’s calendar</em>
          </div>
          {busy.length > 0 ? (
            <div className="calendar-also-people">
              {busy.map((actor) => (
                <div className="calendar-also-person" key={actor}>
                  <span className="calendar-avatar">
                    <Portrait actor={actor} />
                  </span>
                  <span>
                    <strong>{ACTORS[actor].name}</strong>
                    <em>{ACTORS[actor].role}</em>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="calendar-also-empty">
              The rest of the team is heads-down.
            </p>
          )}
        </div>

        <footer className="calendar-actions">
          <span className="calendar-hint">
            The first conversation locks slot 1. You can change the pending slot
            at your desk until you start it.
          </span>
          <div className="calendar-buttons">
            <button
              className="secondary-button"
              onClick={bookSuggested}
              disabled={suggested.length === 0 || !slotsFree}
            >
              Book suggested plan
            </button>
            <button
              className="primary-button"
              onClick={book}
              disabled={!canBook}
            >
              {isEditing
                ? 'Update schedule'
                : `Book ${state.slotsTotal} conversation${
                    state.slotsTotal === 1 ? '' : 's'
                  }`}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
