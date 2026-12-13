import { useRef } from 'react';
import { NOTEBOOK_CEO_SUMMARY } from '../engine/content';
import { getDayName, getNotebookData } from '../engine/game';
import { getLegalTier, legalStatusLabel } from '../engine/legal';
import type { GameState } from '../engine/types';
import { playSfx } from './audio';
import { useDialogFocus } from './useDialogFocus';
import { useSurfaceKeys } from './useSurfaceKeys';

interface Props {
  state: GameState;
  onClose: () => void;
}

export function Notebook({ state, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, true);
  const { facts, openQuestions, assets, focus, tomorrow } =
    getNotebookData(state);

  useSurfaceKeys(
    (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    },
    { allowModifiers: true },
  );

  return (
    <div className="overlay notebook-overlay">
      <article
        className="notebook-paper"
        ref={panel}
        role="dialog"
        aria-label="Notebook"
        tabIndex={-1}
        data-autofocus
      >
        <div className="notebook-binding" aria-hidden="true">
          {Array.from({ length: 18 }, (_, index) => (
            <span key={index} />
          ))}
        </div>

        <header className="notebook-head">
          <div>
            <h2>Notebook</h2>
            <p className="notebook-sub">{getDayName(state.day)}</p>
          </div>
        </header>

        <section className="notebook-brief">
          <span className="eyebrow">THE CEO BRIEF</span>
          <p>{NOTEBOOK_CEO_SUMMARY}</p>
          <p className="notebook-legal">
            Demo data: {legalStatusLabel(getLegalTier(state))}
          </p>
        </section>

        {focus && (
          <section className="notebook-focus">
            <span className="eyebrow">TODAY’S FOCUS</span>
            <p>{focus}</p>
          </section>
        )}

        <div className="notebook-columns">
          <section>
            <div className="notebook-section-head">
              <h3>What you have learned</h3>
              <span>
                {facts.length} {facts.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {facts.length === 0 ? null : (
              <ol className="notebook-facts">
                {facts.map((fact, index) => (
                  <li key={fact.id} className="notebook-fact">
                    <span className="notebook-num">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <h4>{fact.title}</h4>
                      <p className="notebook-fact-meta">
                        {fact.source}
                        {fact.day ? ` · ${getDayName(fact.day)}` : ''}
                        {fact.updatedFrom
                          ? ` · updated after “${fact.updatedFrom}”`
                          : ''}
                      </p>
                      <p>{fact.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section>
            <div className="notebook-section-head">
              <h3>Still unknown</h3>
              <span>{openQuestions.length} open</span>
            </div>

            {openQuestions.length === 0 ? null : (
              <div className="notebook-unknowns">
                {openQuestions.map((question) => (
                  <div
                    key={`${question.actor}-${question.question}`}
                    className="notebook-unknown"
                  >
                    <strong>{question.name}</strong>
                    <p>{question.question}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="notebook-assets">
          <div className="notebook-section-head">
            <h3>Demo assets so far</h3>
            <span>{assets.length}</span>
          </div>
          <ul>
            {assets.map((asset) => (
              <li key={asset}>{asset}</li>
            ))}
          </ul>
        </section>

        {tomorrow.length > 0 && (
          <section className="notebook-tomorrow">
            <span className="eyebrow">TOMORROW</span>
            <p>
              {tomorrow.map((person) => person.name).join(', ')} asked for time.
            </p>
          </section>
        )}

        <footer className="notebook-foot">
          <button
            className="primary-button"
            onClick={() => {
              playSfx('select');
              onClose();
            }}
          >
            Close
          </button>
        </footer>
      </article>
    </div>
  );
}
