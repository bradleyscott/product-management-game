import { useEffect, useRef } from 'react';
import { getDayName } from '../engine/game';
import type { RecapData } from '../engine/types';
import { useDialogFocus } from './useDialogFocus';

interface Props {
  recap: RecapData;
  onContinue: () => void;
}

export function Recap({ recap, onContinue }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue]);

  return (
    <div className="overlay recap-overlay">
      <div
        className="recap-paper"
        ref={panel}
        role="dialog"
        aria-label="End of day recap"
      >
        <header className="recap-head">
          <div>
            <div className="eyebrow">SUNSET · DAY {recap.day}</div>
            <h2>{getDayName(recap.day)}</h2>
            <p>The day is done. Here is what moved.</p>
          </div>
          <div className="recap-stamp stamp-working">END OF DAY</div>
        </header>

        <section className="recap-block">
          <span className="eyebrow">THE WORK</span>
          <h3>{recap.workTitle}</h3>
          <p>{recap.workResult}</p>
        </section>

        <div className="recap-columns">
          <section>
            <div className="recap-section-head">
              <h3>What you learned</h3>
              <span>{recap.facts.length}</span>
            </div>
            {recap.facts.length === 0 && (
              <p className="empty-note">
                No new facts today. That is a cost of its own.
              </p>
            )}
            {recap.facts.map((f) => (
              <div key={f.id} className="recap-fact">
                <strong>{f.title}</strong>
                <p>{f.body}</p>
              </div>
            ))}
          </section>

          <section>
            <div className="recap-section-head">
              <h3>Still unknown</h3>
              <span>{recap.openQuestions.length}</span>
            </div>
            {recap.openQuestions.length === 0 && (
              <p className="empty-note">
                You know enough. Or you stopped asking.
              </p>
            )}
            {recap.openQuestions.map((q) => (
              <div key={q.actor} className="recap-open">
                <strong>{q.name}</strong>
                <p>{q.question}</p>
              </div>
            ))}
          </section>
        </div>

        <section className="recap-assets">
          <span className="eyebrow">DEMO ASSETS</span>
          <div>
            {recap.assets.map((a) => (
              <span key={a} className="recap-asset">
                {a}
              </span>
            ))}
          </div>
        </section>

        <footer className="recap-foot">
          <div className="recap-actions">
            <button
              className="primary-button"
              data-autofocus
              onClick={onContinue}
            >
              Continue
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
