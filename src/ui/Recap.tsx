import { useRef } from 'react';
import { getDayName } from '../engine/game';
import type { RecapData } from '../engine/types';
import { useDialogFocus } from './useDialogFocus';
import { useSurfaceKeys } from './useSurfaceKeys';

interface Props {
  recap: RecapData;
  onContinue: () => void;
}

export function Recap({ recap, onContinue }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, true);

  useSurfaceKeys(
    (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onContinue();
      }
    },
    { allowModifiers: true },
  );

  return (
    <div className="overlay recap-overlay">
      <div
        className="recap-paper"
        ref={panel}
        role="dialog"
        aria-label="End of day recap"
        tabIndex={-1}
        data-autofocus
      >
        <header className="recap-head">
          <div>
            <h2>{getDayName(recap.day)}</h2>
          </div>
          <div className="recap-stamp stamp-working">END OF DAY</div>
        </header>

        <section className="recap-block">
          <h3>{recap.workTitle}</h3>
          <p>{recap.workResult}</p>
        </section>

        <div className="recap-columns">
          <section>
            <div className="recap-section-head">
              <h3>What you learned today</h3>
              <span>{recap.facts.length}</span>
            </div>
            {recap.facts.map((f) => (
              <div key={f.id} className="recap-fact">
                <strong>{f.title}</strong>
                <p className="recap-fact-meta">
                  {f.source} · today
                  {f.updatedFrom ? ` · updated after “${f.updatedFrom}”` : ''}
                </p>
                <p>{f.body}</p>
              </div>
            ))}
          </section>

          <section>
            <div className="recap-section-head">
              <h3>Still unknown</h3>
              <span>{recap.openQuestions.length}</span>
            </div>
            {recap.openQuestions.map((q) => (
              <div key={`${q.actor}-${q.question}`} className="recap-open">
                <strong>{q.name}</strong>
                <p>{q.question}</p>
              </div>
            ))}
          </section>
        </div>

        <section className="recap-assets">
          <span className="eyebrow">DEMO ASSETS SO FAR</span>
          <div>
            {recap.assets.map((a) => (
              <span key={a} className="recap-asset">
                {a}
              </span>
            ))}
          </div>
        </section>

        {recap.tomorrow.length > 0 && (
          <section className="recap-assets">
            <span className="eyebrow">TOMORROW</span>
            <div>
              {recap.tomorrow.map((person) => (
                <span key={person.actor} className="recap-asset">
                  {person.name} asked for time
                </span>
              ))}
            </div>
          </section>
        )}

        <footer className="recap-foot">
          <div className="recap-actions">
            <button className="primary-button" onClick={onContinue}>
              Continue
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
