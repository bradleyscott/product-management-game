import { useEffect, useRef, useState } from 'react';
import { shareTitle, shareUrl } from '../engine/share';
import type { GameState } from '../engine/types';
import { shareOrCopy } from './clipboard';
import { useDialogFocus } from './useDialogFocus';
import { playGrade } from './audio';

interface Props {
  state: GameState;
  onRestart: () => void;
}

type CopyStatus = 'idle' | 'copied' | 'failed';

export function Ending({ state, onRestart }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const resetTimer = useRef<number | undefined>(undefined);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');
  useDialogFocus(panel, true);
  const outcome = state.outcome;
  const url = shareUrl(state, window.location.href);

  useEffect(() => {
    if (outcome) playGrade(outcome.grade);
  }, [outcome?.grade]);

  useEffect(
    () => () => {
      if (resetTimer.current !== undefined)
        window.clearTimeout(resetTimer.current);
    },
    [],
  );

  if (!outcome) return null;

  const setStatus = (status: CopyStatus) => {
    setCopyStatus(status);
    if (resetTimer.current !== undefined)
      window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setCopyStatus('idle'), 1600);
  };

  const share = async () => {
    if (!url) return;

    const result = await shareOrCopy(
      { title: shareTitle(outcome), url },
      {
        canShare: typeof navigator.share === 'function',
        useShareSheet: window.matchMedia('(pointer: coarse)').matches,
      },
    );
    if (result === 'shared' || result === 'cancelled') return;
    setStatus(result);
  };

  return (
    <div className="ending-layer">
      <div
        className={`ending retro grade-${outcome.grade}`}
        ref={panel}
        role="dialog"
        aria-label="Week result"
      >
        <div className="retro-head">
          <div>
            <p className="retro-kicker">Cedar &amp; Salt · week in review</p>
            <div className="ending-archetype">{outcome.archetype}</div>
            <h1>{outcome.headline}</h1>
          </div>
          <div
            className="retro-grade"
            role="img"
            aria-label={`Grade ${outcome.grade}, score ${outcome.score}`}
          >
            <strong>{outcome.grade}</strong>
            <em>{outcome.score}</em>
          </div>
        </div>

        <p className="ending-demo">{outcome.demoText}</p>

        <section className="ending-score">
          <span className="eyebrow">SCORE</span>
          <div className="ending-score-chips">
            {outcome.breakdown
              .filter((part) => part.label !== 'Base')
              .map((part) => (
                <span key={part.label} className="recap-asset">
                  {part.label} {part.points > 0 ? '+' : ''}
                  {part.points}
                </span>
              ))}
          </div>
        </section>

        <div className="retro-columns">
          <section>
            <h2>What happened</h2>
            <ul>
              {outcome.retro.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2>What you learned</h2>
            <ul>
              {outcome.lessons.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
          {outcome.nextSteps.length > 0 && (
            <section>
              <h2>Next</h2>
              <ul>
                {outcome.nextSteps.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="ending-actions">
          <button className="secondary-button" onClick={share}>
            {copyStatus === 'copied'
              ? 'Link copied'
              : copyStatus === 'failed'
                ? 'Copy failed'
                : 'Copy result link'}
          </button>
          <button className="primary-button" data-autofocus onClick={onRestart}>
            Play again
          </button>
          <span className="ending-seed">seed {state.seed}</span>
        </div>
      </div>
    </div>
  );
}
