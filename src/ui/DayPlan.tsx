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
import { StatusBar } from './StatusBar';

interface Props {
  state: GameState;
  showShortcuts: boolean;
  onGoToDana: () => void;
  onOpenCalendar: () => void;
  onTalk: (actor: ActorId) => void;
  onGoToWork: () => void;
  onGoToDemo: () => void;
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
}: Props) {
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

  return (
    <div className="hub-layer is-compact">
      <div className="day-plan-wrap">
        <StatusBar state={state} />
        <div className="panel day-plan" aria-label="Today's plan">
          <div className="day-plan-head">
            <div>
              <div className="eyebrow">TODAY’S CONVERSATIONS</div>
              <h2>{danaIntro ? 'Dana wants to see you.' : 'Your day.'}</h2>
            </div>
            <span className="day-plan-count">
              {done}/{total} heard
            </span>
          </div>

          {danaIntro ? (
            <>
              <p className="day-plan-copy">
                Dana is at the meeting nook with the brief. The rest of the
                office is settling in.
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
                Only people on the calendar will have a real conversation today.
              </p>
              <button
                className="primary-button full-width"
                onClick={onOpenCalendar}
              >
                Open today’s conversations →
              </button>
              <p className="day-plan-hint">
                Your desk holds the calendar and your notebook. Everyone else is
                office chat.
              </p>
            </>
          ) : (
            <>
              <ol className="plan-rows">
                {booked.map((actor, index) => {
                  const isDone = completed.includes(actor);
                  const isNext = next === actor;
                  return (
                    <li
                      key={`${actor}-${index}`}
                      className={`plan-row ${isDone ? 'is-done' : ''} ${
                        isNext ? 'is-next' : ''
                      }`}
                    >
                      <span className="plan-order">
                        {isDone ? '✓' : index + 1}
                      </span>
                      <span className="plan-body">
                        <strong>{actorLabel(actor)}</strong>
                        <em>
                          {ACTORS[actor].home} ·{' '}
                          {isDone
                            ? 'heard'
                            : isNext
                              ? 'next'
                              : 'scheduled later'}
                        </em>
                      </span>
                      {isNext && (
                        <button
                          className="plan-go"
                          onClick={() => {
                            playSfx('select');
                            onTalk(actor);
                          }}
                        >
                          Go →
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
              {unchosen.length > 0 && (
                <p className="day-plan-not-today">
                  <span>Not today</span> {unchosen.map(actorLabel).join(' · ')}
                </p>
              )}
              <div className="day-plan-actions">
                {!allDone && pending.length > 0 && (
                  <button className="secondary-button" onClick={onOpenCalendar}>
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
              <p className="day-plan-hint">
                {allDone
                  ? state.day === 3
                    ? 'The room is ready. Cedar & Salt is next.'
                    : 'The conversations are done. The board is next.'
                  : 'You can change the pending conversation at your desk until you start it.'}{' '}
                {showShortcuts ? '? for shortcuts.' : ''}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
