import { useEffect, useRef, useState } from 'react';
import { shareText } from '../engine/score';
import type { GameState } from '../engine/types';
import { useDialogFocus } from './useDialogFocus';
import { playGrade } from './audio';

interface Props {
  state: GameState;
  onRestart: () => void;
}

export function Ending({ state, onRestart }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  useDialogFocus(panel, true);
  const outcome = state.outcome;

  useEffect(() => {
    if (outcome) playGrade(outcome.grade);
  }, [outcome?.grade]);

  if (!outcome) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareText(state));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="ending-layer">
      <div
        className={`ending grade-${outcome.grade}`}
        ref={panel}
        role="dialog"
        aria-label="Week result"
      >
        <div className="ending-top">
          <div>
            <div className="eyebrow">
              THE DEMO · CEDAR & SALT HOSPITALITY · THE WHARF
            </div>
            <div className="ending-archetype">{outcome.archetype}</div>
            <h1>{outcome.headline}</h1>
          </div>
          <div className={`grade-badge grade-${outcome.grade}`}>
            <span>WEEK</span>
            <strong>{outcome.grade}</strong>
            <span>{outcome.score}</span>
          </div>
        </div>

        <p className="ending-demo">{outcome.demoText}</p>

        <div className="ending-columns">
          <section>
            <div className="eyebrow">RECAP</div>
            <ul>
              {outcome.retro.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
          <section>
            <div className="eyebrow">WHAT YOU LEARNED</div>
            <ul>
              {outcome.lessons.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        </div>

        <div className="ending-actions">
          <button className="primary-button" data-autofocus onClick={onRestart}>
            Play again
          </button>
          <button className="secondary-button" onClick={copy}>
            {copied ? 'Copied' : 'Copy result'}
          </button>
          <span className="ending-seed">seed {state.seed}</span>
        </div>
      </div>
    </div>
  );
}
