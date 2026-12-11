import { useEffect, useRef, useState } from 'react';
import {
  getBookableActors,
  getCompletedBooked,
  getDayName,
  getNextBooked,
  getPendingBooked,
  isDanaIntro,
} from '../engine/game';
import type { ActorId, GameState } from '../engine/types';
import { ACTORS } from '../engine/content';
import { playSfx } from './audio';
import { SoundToggle } from './Sound';
import { StatusBar } from './StatusBar';

interface Props {
  state: GameState;
  showShortcuts: boolean;
  onGoToDana: () => void;
  onOpenCalendar: () => void;
  onTalk: (actor: ActorId) => void;
  onGoToWork: () => void;
  onGoToDemo: () => void;
  onHeightChange: (height: number) => void;
}

function actorLabel(actor: ActorId): string {
  return ACTORS[actor].name;
}

export function DayPlan({
  state,
  showShortcuts,
  onGoToDana,
  onOpenCalendar,
  onTalk,
  onGoToWork,
  onGoToDemo,
  onHeightChange,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const danaIntro = isDanaIntro(state);
  const completed = getCompletedBooked(state);
  const pending = getPendingBooked(state);
  const next = getNextBooked(state);
  const roster = getBookableActors(state);
  const booked = state.booked;
  const unchosen = roster.filter((actor) => !booked.includes(actor));
  const done = completed.length;
  const total = state.slotsTotal;
  const allDone = state.slotsLeft === 0;

  useEffect(() => {
    const element = sheet.current;
    if (!element) return;
    const media = window.matchMedia('(max-width: 760px)');
    const report = () => {
      onHeightChange(
        media.matches ? element.getBoundingClientRect().height : 0,
      );
    };
    const observer = new ResizeObserver(report);
    observer.observe(element);
    report();
    media.addEventListener('change', report);
    return () => {
      observer.disconnect();
      media.removeEventListener('change', report);
      onHeightChange(0);
    };
  }, [onHeightChange]);

  return (
    <div
      ref={sheet}
      className={`hub-layer is-compact ${expanded ? 'is-expanded' : 'is-peek'}`}
    >
      <div className="day-plan-wrap">
        <StatusBar state={state} />
        <div className="panel day-plan" aria-label="Today's plan">
          <div className="day-plan-mobile-head">
            <div className="day-plan-day">
              <span className="eyebrow">TODAY</span>
              <strong>{getDayName(state.day)}</strong>
            </div>
            <div className="day-plan-mobile-meta">
              <span className="day-plan-left">
                {allDone ? 'Done today' : `${state.slotsLeft} left today`}
              </span>
            </div>
            <SoundToggle className="plan-sound-toggle" />
            <button
              type="button"
              className="day-plan-expand"
              aria-expanded={expanded}
              aria-controls="day-plan-body"
              aria-label={expanded ? 'Collapse plan' : 'Expand plan'}
              onClick={() => setExpanded((open) => !open)}
            >
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={expanded ? 'm6 10 6 6 6-6' : 'm6 14 6-6 6 6'} />
              </svg>
            </button>
          </div>

          <div className="day-plan-head">
            <div>
              <div className="eyebrow">TODAY’S CONVERSATIONS</div>
              <h2>{danaIntro ? 'Dana wants to see you.' : 'Your day.'}</h2>
            </div>
            <span className="day-plan-count">
              {done}/{total} heard
            </span>
          </div>

          <div id="day-plan-body" className="day-plan-body">
            {danaIntro ? (
              <>
                <p className="day-plan-copy">
                  Dana is at the meeting nook with the brief.
                </p>
                <div className="calendar-fixed is-now">
                  <span className="calendar-fixed-dot" />
                  <span>
                    <strong>Dana — CEO brief</strong>
                    <em>Meeting nook · now</em>
                  </span>
                </div>
                <button
                  className="primary-button full-width"
                  onClick={onGoToDana}
                >
                  Go to Dana →
                </button>
              </>
            ) : state.booked.length === 0 ? (
              <>
                <p className="day-plan-copy">
                  Your calendar is empty. Book {total}{' '}
                  {total === 1 ? 'conversation' : 'conversations'} at your desk.
                </p>
                <button
                  className="primary-button full-width"
                  onClick={onOpenCalendar}
                >
                  Book conversations →
                </button>
              </>
            ) : (
              <>
                <ol className="plan-rows">
                  {booked.map((actor, index) => {
                    const isDone = completed.includes(actor);
                    const isNext = next === actor;
                    if (isNext) {
                      return (
                        <li
                          key={`${actor}-${index}`}
                          className="plan-row is-next"
                        >
                          <button
                            type="button"
                            className="plan-row-hit"
                            onClick={() => {
                              playSfx('select');
                              onTalk(actor);
                            }}
                          >
                            <span className="plan-order">{index + 1}</span>
                            <span className="plan-body">
                              <strong>{actorLabel(actor)}</strong>
                              <em>{ACTORS[actor].home} · next</em>
                            </span>
                            <span className="plan-go">
                              Go
                              <svg
                                viewBox="0 0 24 24"
                                width="1em"
                                height="1em"
                                aria-hidden="true"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M5 12h14M13 6l6 6-6 6" />
                              </svg>
                            </span>
                          </button>
                        </li>
                      );
                    }
                    return (
                      <li
                        key={`${actor}-${index}`}
                        className={`plan-row ${isDone ? 'is-done' : ''}`}
                      >
                        <span className="plan-order">
                          {isDone ? '✓' : index + 1}
                        </span>
                        <span className="plan-body">
                          <strong>{actorLabel(actor)}</strong>
                          <em>
                            {ACTORS[actor].home}
                            {isDone ? '' : ' · scheduled later'}
                          </em>
                        </span>
                      </li>
                    );
                  })}
                </ol>
                {unchosen.length > 0 && (
                  <p className="day-plan-not-today">
                    <span>Not today</span>{' '}
                    {unchosen.map(actorLabel).join(' · ')}
                  </p>
                )}
                <div className="day-plan-actions">
                  {!allDone && pending.length > 0 && (
                    <button
                      className="secondary-button"
                      onClick={onOpenCalendar}
                    >
                      Edit schedule
                    </button>
                  )}
                  {allDone && (
                    <button
                      className="primary-button"
                      onClick={state.day === 3 ? onGoToDemo : onGoToWork}
                    >
                      {state.day === 3 ? 'Go to the demo' : 'Go to the board'} →
                    </button>
                  )}
                </div>
                {showShortcuts && (
                  <p className="day-plan-hint">? for shortcuts.</p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
