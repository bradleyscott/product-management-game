import { useRef, useState } from 'react';
import { DEMO_FRAMINGS } from '../engine/content';
import { getDemoReadiness } from '../engine/demo';
import type { GameState } from '../engine/types';
import { useDialogFocus } from './useDialogFocus';
import { useSurfaceKeys } from './useSurfaceKeys';
import { playSfx } from './audio';

interface Props {
  state: GameState;
  showShortcuts: boolean;
  onChoose: (id: string) => void;
}

const STATUS_LABEL = {
  ready: 'Ready',
  workable: 'Workable',
  risk: 'Legal risk',
} as const;

export function Demo({ state, showShortcuts, onChoose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(DEMO_FRAMINGS[0].id);
  useDialogFocus(panel, true);
  const readiness = getDemoReadiness(state);

  useSurfaceKeys((e) => {
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= DEMO_FRAMINGS.length) {
      e.preventDefault();
      playSfx('select');
      setSelected(DEMO_FRAMINGS[n - 1].id);
    }
  });

  const chosen =
    DEMO_FRAMINGS.find((f) => f.id === selected) ?? DEMO_FRAMINGS[0];

  return (
    <div className="overlay demo-overlay">
      <div
        className="panel demo-panel paper-panel"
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
            {readiness.legal.risk
              ? `Legal risk: ${readiness.legal.label}.`
              : `Legal: ${readiness.legal.label}.`}
          </p>
        </header>

        <section className="demo-readiness" aria-label="Demo assets">
          <div className="demo-readiness-head">
            <span className="eyebrow">YOUR DEMO</span>
            <span
              className={`demo-readiness-legal ${
                readiness.legal.risk ? 'is-risk' : 'is-safe'
              }`}
            >
              {readiness.legal.label}
            </span>
          </div>
          <ul className="demo-asset-list">
            {readiness.assets.map((asset) => (
              <li
                key={asset.id}
                className={asset.ready ? 'is-ready' : 'is-missing'}
              >
                <strong>{asset.label}</strong>
                <span>{asset.note}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="demo-options">
          {DEMO_FRAMINGS.map((framing, index) => {
            const readinessForFraming = readiness.framings[framing.id];
            return (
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
                <span className="demo-option-head">
                  <strong>{framing.title}</strong>
                  <span
                    className={`demo-readiness-badge is-${readinessForFraming.status}`}
                  >
                    {STATUS_LABEL[readinessForFraming.status]}
                  </span>
                </span>
                <span className="demo-option-tradeoff">{framing.tradeoff}</span>
                <small className="demo-readiness-note">
                  {readinessForFraming.note}
                </small>
              </button>
            );
          })}
        </div>

        <footer className="demo-foot">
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
