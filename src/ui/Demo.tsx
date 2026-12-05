import { useEffect, useRef, useState } from 'react';
import { DEMO_FRAMINGS } from '../engine/content';
import { getCurrentWork } from '../engine/game';
import type { GameState } from '../engine/types';
import { useDialogFocus } from './useDialogFocus';
import { playSfx } from './audio';

interface Props {
  state: GameState;
  showShortcuts: boolean;
  onChoose: (id: string) => void;
}

export function Demo({ state, showShortcuts, onChoose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(DEMO_FRAMINGS[0].id);
  useDialogFocus(panel, true);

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
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= DEMO_FRAMINGS.length) {
        e.preventDefault();
        playSfx('select');
        setSelected(DEMO_FRAMINGS[n - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const chosen =
    DEMO_FRAMINGS.find((f) => f.id === selected) ?? DEMO_FRAMINGS[0];

  return (
    <div className="overlay demo-overlay">
      <div
        className="panel demo-panel"
        ref={panel}
        role="dialog"
        aria-label="The demo"
      >
        <header>
          <div className="eyebrow">
            CEDAR & SALT HOSPITALITY · THE WHARF · WEDNESDAY 2:30
          </div>
          <h2>What story do you open with?</h2>
          <p className="panel-sub">
            The Cedar & Salt ops director, the flagship front desk lead, Dana
            and Marcus are in the room. You have{' '}
            {getCurrentWork(state).toLowerCase()} and{' '}
            {state.flags.demo_data_safe
              ? 'a synthetic demo dataset'
              : 'the raw demo data, which is not cleared'}
            .{' '}
            {state.flags.predictor_built
              ? 'The AI predictor is a demo-quality build.'
              : 'The AI predictor is a roadmap slide.'}
          </p>
        </header>

        <div className="demo-options">
          {DEMO_FRAMINGS.map((framing, index) => (
            <button
              key={framing.id}
              type="button"
              className={`demo-option ${selected === framing.id ? 'is-selected' : ''}`}
              data-autofocus={index === 0 ? true : undefined}
              onClick={() => {
                playSfx('select');
                setSelected(framing.id);
              }}
            >
              {showShortcuts && (
                <span className="choice-number">{index + 1}</span>
              )}
              <strong>{framing.title}</strong>
              <span>{framing.tradeoff}</span>
            </button>
          ))}
        </div>

        <footer className="demo-foot">
          {showShortcuts && (
            <span className="demo-hint">
              1–3 choose · Enter select · run when ready
            </span>
          )}
          <button
            className="primary-button"
            onClick={() => {
              playSfx('confirm');
              onChoose(chosen.id);
            }}
          >
            Run the demo →
          </button>
        </footer>
      </div>
    </div>
  );
}
