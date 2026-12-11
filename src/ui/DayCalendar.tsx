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

  const weekDays = ['Mon', 'Tue', 'Wed'];

  const slotHours = [10, 13, 15];
  const hourTop = (hour: number) => `${((hour - 9) / 9) * 100}%`;
  const hourHeight = (hours: number) => `${(hours / 9) * 100}%`;

  return (
    <div className="hub-layer workbench-layer">
      <StatusBar state={state} />
      <div
        className="panel hub-panel day-calendar workbench wb-takeover"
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

        <div className="wb-calendar-layout">
          <aside className="wb-bench">
            <div className="wb-bench-head">
              <p className="eyebrow">The team</p>
              <h3>Who gets a slot?</h3>
            </div>
            <div className="wb-bench-list">
              {available.map((actor, index) => {
                const openQuestions = getOpenWorkQuestionsForActor(
                  state,
                  actor,
                );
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
                    className="wb-bench-card"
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
                    <span className="wb-bench-main">
                      <strong>
                        {ACTORS[actor].name}
                        <em>{ACTORS[actor].role}</em>
                      </strong>
                      <span className="wb-bench-focus">
                        {ACTORS[actor].focus}
                      </span>
                      {question && (
                        <span className="wb-bench-open">
                          Open: {question}
                          {moreQuestions}
                        </span>
                      )}
                      <span className="wb-bench-meta">
                        {ACTORS[actor].home}
                        {asked ? ' · Asked for time' : ''}
                        {followUp ? ' · Follow-up' : ''}
                      </span>
                    </span>
                    <span className="wb-bench-add">
                      {slotsFree ? 'Book' : 'Full'}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="wb-spread">
            <div className="wb-spread-head">
              <p className="eyebrow">This week</p>
              <span>
                {filledPending.length}/{pendingIndices.length} booked today
              </span>
            </div>

            <div className="wb-week-grid">
              <div className="wb-time-rail" aria-hidden="true">
                {Array.from({ length: 9 }, (_, i) => 9 + i).map((hour) => (
                  <span key={hour} style={{ top: hourTop(hour) }}>
                    {String(hour).padStart(2, '0')}:00
                  </span>
                ))}
              </div>

              {weekDays.map((label, index) => {
                const day = index + 1;
                const isToday = day === state.day;
                const isPast = day < state.day;
                return (
                  <div
                    key={label}
                    className={`wb-day-col ${isToday ? 'is-today' : ''} ${
                      isPast ? 'is-past' : ''
                    }`}
                  >
                    <div className="wb-day-head">
                      <span>{label}</span>
                      <strong>
                        {isToday ? 'Today' : isPast ? 'Done' : 'Upcoming'}
                      </strong>
                      <em>
                        {isToday
                          ? `${filledPending.length}/${pendingIndices.length} booked`
                          : isPast
                            ? '2 conversations'
                            : day === 3
                              ? 'Demo 2:30'
                              : '2 conversations'}
                      </em>
                    </div>
                    <div className="wb-day-body">
                      {isToday ? (
                        <>
                          {state.day === 1 && (
                            <div
                              className="wb-event is-fixed"
                              style={{
                                top: hourTop(9),
                                height: hourHeight(0.75),
                              }}
                            >
                              <strong>Dana — the brief</strong>
                              <span>Meeting nook</span>
                            </div>
                          )}

                          {draft.map((actor, slotIndex) => {
                            const done = slotIndex < pendingStart;
                            const hour = slotHours[slotIndex] ?? 15;
                            return (
                              <div
                                key={slotIndex}
                                className={`wb-event ${
                                  actor && !done
                                    ? 'is-booked'
                                    : done
                                      ? 'is-done'
                                      : 'is-open'
                                }`}
                                style={{
                                  top: hourTop(hour),
                                  height: hourHeight(1.5),
                                }}
                              >
                                {actor ? (
                                  <>
                                    <span className="wb-event-main">
                                      <span className="wb-avatar">
                                        <Portrait actor={actor} />
                                      </span>
                                      <span>
                                        <strong>{ACTORS[actor].name}</strong>
                                        <span>
                                          {ACTORS[actor].role} ·{' '}
                                          {ordinal(slotIndex)} conversation
                                        </span>
                                      </span>
                                    </span>
                                    {done ? (
                                      <span className="wb-event-tag">
                                        Heard
                                      </span>
                                    ) : (
                                      <button
                                        className="wb-slot-remove"
                                        onClick={() => removeSlot(slotIndex)}
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <strong>Open slot</strong>
                                    <span>Choose from the team</span>
                                  </>
                                )}
                              </div>
                            );
                          })}

                          <div
                            className={`wb-event ${
                              state.day === 3 ? 'is-demo' : 'is-focus'
                            }`}
                            style={{
                              top: hourTop(state.day === 3 ? 14.5 : 16.5),
                              height: hourHeight(0.75),
                            }}
                          >
                            <strong>
                              {state.day === 3
                                ? 'Cedar & Salt demo'
                                : 'Team focus — the board'}
                            </strong>
                            <span>
                              {state.day === 3
                                ? 'The Wharf · 2:30'
                                : 'After the conversations'}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          {isPast ? (
                            <div
                              className="wb-event is-past"
                              style={{
                                top: hourTop(10),
                                height: hourHeight(3.5),
                              }}
                            >
                              <strong>Day complete</strong>
                              <span>Conversations and focus</span>
                            </div>
                          ) : (
                            <>
                              <div
                                className="wb-event is-ghost"
                                style={{
                                  top: hourTop(10),
                                  height: hourHeight(1.5),
                                }}
                              >
                                <strong>
                                  {day === 3
                                    ? '1 conversation'
                                    : 'Conversation 1'}
                                </strong>
                                <span>
                                  {day === 3
                                    ? 'Before the demo'
                                    : 'Book at the desk'}
                                </span>
                              </div>
                              {day !== 3 ? (
                                <>
                                  <div
                                    className="wb-event is-ghost"
                                    style={{
                                      top: hourTop(13),
                                      height: hourHeight(1.5),
                                    }}
                                  >
                                    <strong>Conversation 2</strong>
                                    <span>Book at the desk</span>
                                  </div>
                                  <div
                                    className="wb-event is-focus"
                                    style={{
                                      top: hourTop(16.5),
                                      height: hourHeight(0.75),
                                    }}
                                  >
                                    <strong>Team focus</strong>
                                    <span>After the conversations</span>
                                  </div>
                                </>
                              ) : (
                                <div
                                  className="wb-event is-demo"
                                  style={{
                                    top: hourTop(14.5),
                                    height: hourHeight(1),
                                  }}
                                >
                                  <strong>Cedar &amp; Salt demo</strong>
                                  <span>The Wharf · 2:30</span>
                                </div>
                              )}
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <footer className="wb-foot calendar-actions">
              <span className="wb-hint">
                The first conversation locks slot 1.
              </span>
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
          </section>
        </div>
      </div>
    </div>
  );
}
