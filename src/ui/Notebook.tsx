import { useEffect, useRef } from 'react';
import { NOTEBOOK_CEO_SUMMARY } from '../engine/content';
import { getDayName, getNotebookData } from '../engine/game';
import type { GameState } from '../engine/types';
import { playSfx } from './audio';
import { useDialogFocus } from './useDialogFocus';

interface Props {
  state: GameState;
  onClose: () => void;
}

export function Notebook({ state, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, true);
  const { facts, openQuestions } = getNotebookData(state);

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
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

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
            <p className="eyebrow">ATTEMPT RECORD</p>
            <h2>Notebook</h2>
            <p className="notebook-sub">
              {getDayName(state.day)} · Day {state.day} of 3
            </p>
          </div>
        </header>

        <section className="notebook-brief">
          <span className="eyebrow">THE CEO BRIEF</span>
          <p>{NOTEBOOK_CEO_SUMMARY}</p>
        </section>

        <div className="notebook-columns">
          <section>
            <div className="notebook-section-head">
              <h3>What you learned</h3>
              <span>
                {facts.length} {facts.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {facts.length === 0 ? (
              <p className="empty-note">
                Nothing yet. Book conversations at your desk. Each fact you
                learn lands here in the order you learned it.
              </p>
            ) : (
              <ol className="notebook-facts">
                {facts.map((fact, index) => (
                  <li key={fact.id} className="notebook-fact">
                    <span className="notebook-num">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <h4>{fact.title}</h4>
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

            {openQuestions.length === 0 ? (
              <p className="empty-note">
                You know enough. Or you stopped asking.
              </p>
            ) : (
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

        <footer className="notebook-foot">
          <button
            className="primary-button"
            onClick={() => {
              playSfx('select');
              onClose();
            }}
          >
            Close notebook
          </button>
        </footer>
      </article>
    </div>
  );
}
