import { useEffect, useRef, useState } from 'react';
import { ACTORS, PERSON_ORDER } from '../engine/content';
import {
  getBeatForActor,
  getKnownForActor,
  getOpenQuestionForActor,
} from '../engine/game';
import type { ActorId, GameState } from '../engine/types';
import { Portrait } from './Portrait';
import { StatusBar } from './StatusBar';
import { useDialogFocus } from './useDialogFocus';
import { playSfx } from './audio';

const warnedInterruptions = new Set<string>();

interface Props {
  state: GameState;
  onTalk: (actor: ActorId) => void;
  onGoToWork: () => void;
  showShortcuts: boolean;
}

export function PeopleHub({ state, onTalk, onGoToWork, showShortcuts }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  useDialogFocus(panel, true);
  const isDemoDay = state.day === 3;

  useEffect(() => {
    if (!state.interruption) return;
    const key = `${state.seed}:${state.interruption}`;
    if (warnedInterruptions.has(key)) return;
    warnedInterruptions.add(key);
    if (/real guest names|real guest data/i.test(state.interruption)) {
      playSfx('warning');
    }
  }, [state.interruption, state.seed]);

  useEffect(() => {
    if (confirmLeave) stayRef.current?.focus();
  }, [confirmLeave]);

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
        if (confirmLeave) {
          e.preventDefault();
          setConfirmLeave(false);
        }
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const cards = Array.from(
          panel.current?.querySelectorAll<HTMLButtonElement>(
            '[data-person]:not(:disabled)',
          ) ?? [],
        );
        if (cards.length > 0) {
          e.preventDefault();
          const index = cards.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const next =
            e.key === 'ArrowDown'
              ? Math.min(cards.length - 1, Math.max(0, index + 1))
              : Math.max(0, index - 1);
          cards[next]?.focus();
        }
        return;
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= PERSON_ORDER.length) {
        const actor = PERSON_ORDER[n - 1];
        const beat = getBeatForActor(state, actor);
        if (state.slotsLeft > 0 && beat) {
          e.preventDefault();
          playSfx('select');
          onTalk(actor);
        } else {
          playSfx('blocked');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmLeave, onTalk, state]);

  const handleGo = () => {
    if (state.slotsLeft > 0) {
      playSfx('select');
      setConfirmLeave(true);
      return;
    }
    playSfx('confirm');
    onGoToWork();
  };

  return (
    <div className="hub-layer">
      <StatusBar state={state} />
      <div
        className="panel hub-panel"
        ref={panel}
        role="dialog"
        aria-label="Choose who to talk to"
      >
        <header className="hub-head">
          <div>
            <div className="eyebrow">TODAY · CONVERSATIONS</div>
            <h2>Who do you want to hear?</h2>
            <p className="panel-sub">
              Each conversation spends one slot.
              {state.day === 3
                ? ' Cedar & Salt arrives after this one.'
                : ' You can choose the team’s focus after these conversations.'}
            </p>
          </div>
        </header>

        {state.interruption && (
          <div className="interruption-callout">
            <span className="eyebrow">INTERRUPTION</span>
            <p>{state.interruption}</p>
          </div>
        )}

        <div className="people-grid">
          {PERSON_ORDER.map((actor, index) => {
            const info = ACTORS[actor];
            const talks = state.talked[actor] ?? 0;
            const beat = getBeatForActor(state, actor);
            const known = getKnownForActor(state, actor);
            const open = getOpenQuestionForActor(state, actor);
            const disabled = state.slotsLeft <= 0 || !beat;
            const talkState =
              talks === 1
                ? 'Follow-up available'
                : talks > 1
                  ? 'Nothing new'
                  : null;
            return (
              <button
                key={actor}
                type="button"
                className={`person-card ${disabled ? 'is-disabled' : ''}`}
                data-person={actor}
                data-autofocus={index === 0 ? true : undefined}
                disabled={disabled}
                onClick={() => {
                  playSfx('select');
                  onTalk(actor);
                }}
              >
                {showShortcuts && (
                  <span className="choice-number">{index + 1}</span>
                )}
                <Portrait actor={actor} />
                <div className="person-body">
                  <div className="person-title">
                    <strong>{info.name}</strong>
                    <span>{info.role}</span>
                  </div>
                  <p className="person-focus">{info.focus}</p>
                  {known ? (
                    <p className="person-known">
                      <span>Known</span> {known}
                    </p>
                  ) : (
                    open && (
                      <p className="person-open">
                        <span>Open</span> {open}
                      </p>
                    )
                  )}
                  {talkState && (
                    <div className="person-meta">
                      <span className="talk-state">{talkState}</span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {confirmLeave ? (
          <div
            className="confirm-row"
            role="alertdialog"
            aria-label="Leave remaining conversations"
          >
            <p>
              Leave {state.slotsLeft}{' '}
              {state.slotsLeft === 1 ? 'conversation' : 'conversations'} on the
              table and go to the {isDemoDay ? 'demo' : 'team focus'}?
            </p>
            <div>
              <button
                className="secondary-button"
                ref={stayRef}
                onClick={() => setConfirmLeave(false)}
              >
                Stay
              </button>
              <button
                className="primary-button"
                onClick={() => {
                  playSfx('confirm');
                  setConfirmLeave(false);
                  onGoToWork();
                }}
              >
                {isDemoDay ? 'Go to the demo' : 'Go to the board'}
              </button>
            </div>
          </div>
        ) : (
          <footer className="hub-foot">
            {showShortcuts && (
              <span className="hub-hint">
                1–5 talk · Up/Down move · Enter open · ? shortcuts
              </span>
            )}
            <button className="secondary-button" onClick={handleGo}>
              {isDemoDay ? 'Go to the demo →' : 'Go to the board →'}
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
