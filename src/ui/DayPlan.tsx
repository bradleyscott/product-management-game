import { useEffect, useRef, useState } from 'react';
import {
  getBookableActors,
  getCompletedBooked,
  getNextBooked,
  getPendingBooked,
  isDanaIntro,
} from '../engine/game';
import type { ActorId, GameState } from '../engine/types';
import { ACTORS } from '../engine/content';
import { playSfx } from './audio';
import { SoundToggle } from './Sound';
import { Portrait } from './Portrait';
import { StatusBar } from './StatusBar';

interface Props {
  state: GameState;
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

  const pendingBooked = booked.filter((actor) => !completed.includes(actor));
  const peekPortraits: ActorId[] = danaIntro
    ? ['dana']
    : booked.length === 0
      ? roster.slice(0, 5)
      : allDone
        ? completed
        : next
          ? [next, ...pendingBooked.filter((actor) => actor !== next)]
          : [];
  const peekIsStack = booked.length === 0 && !danaIntro;
  const peekKicker = danaIntro
    ? 'Brief'
    : booked.length === 0
      ? null
      : allDone
        ? 'Ready'
        : 'Next';
  const peekTitle = danaIntro
    ? 'Dana has the brief'
    : booked.length === 0
      ? 'Book conversations'
      : allDone
        ? state.day === 3
          ? 'The room is ready'
          : 'The board is ready'
        : next
          ? `${actorLabel(next)} is next`
          : 'Book conversations';
  const peekSub = danaIntro
    ? 'Meeting nook'
    : booked.length === 0
      ? null
      : allDone
        ? state.day === 3
          ? 'Cedar & Salt · 2:30'
          : 'Team focus'
        : next
          ? `${ACTORS[next].role} · ${ACTORS[next].home}`
          : null;
  const peekAction = danaIntro
    ? onGoToDana
    : booked.length === 0
      ? onOpenCalendar
      : allDone
        ? state.day === 3
          ? onGoToDemo
          : onGoToWork
        : next
          ? () => onTalk(next)
          : onOpenCalendar;

  return (
    <div
      ref={sheet}
      className={`hub-layer is-compact ${expanded ? 'is-expanded' : 'is-peek'}`}
    >
      <div className="day-plan-wrap">
        <StatusBar state={state} />
        <div className="panel day-plan" aria-label="Today's plan">
          <div className="day-plan-mobile-head">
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

          {!expanded && (
            <button
              type="button"
              className="day-peek"
              onClick={() => {
                playSfx('select');
                peekAction();
              }}
            >
              <span
                className={`day-peek-art ${peekIsStack ? 'is-stack' : ''} ${
                  allDone ? 'is-done' : ''
                }`}
                aria-hidden="true"
              >
                {peekPortraits.map((actor, index) => (
                  <span
                    key={actor}
                    className={`day-peek-portrait ${
                      index === 0 && !peekIsStack ? 'is-lead' : ''
                    }`}
                  >
                    <Portrait actor={actor} />
                  </span>
                ))}
                {allDone && <span className="day-peek-check">✓</span>}
              </span>
              <span className="day-peek-copy">
                {peekKicker && (
                  <span className="day-peek-kicker">{peekKicker}</span>
                )}
                <strong>{peekTitle}</strong>
                {peekSub && <span className="day-peek-sub">{peekSub}</span>}
              </span>
              <span className="day-peek-go" aria-hidden="true">
                →
              </span>
              <span className="day-peek-track" aria-hidden="true">
                {Array.from({ length: total }, (_, index) => (
                  <i key={index} className={index < done ? 'is-done' : ''} />
                ))}
              </span>
            </button>
          )}

          <div className="day-plan-head">
            <h2>{danaIntro ? 'Dana wants to see you.' : 'Conversations'}</h2>
            <span className="day-plan-count">
              {done}/{total} heard
            </span>
          </div>

          <div id="day-plan-body" className="day-plan-body">
            {danaIntro ? (
              <>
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
                              <em>{ACTORS[actor].home}</em>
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
                          <em>{ACTORS[actor].home}</em>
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
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
