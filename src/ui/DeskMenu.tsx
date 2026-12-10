import { useEffect, useRef } from 'react';
import { getNotebookFacts } from '../engine/game';
import type { GameState } from '../engine/types';
import { playSfx } from './audio';
import { useDialogFocus } from './useDialogFocus';

interface Props {
  state: GameState;
  showShortcuts: boolean;
  onCalendar: () => void;
  onNotebook: () => void;
  onClose: () => void;
}

export function DeskMenu({
  state,
  showShortcuts,
  onCalendar,
  onNotebook,
  onClose,
}: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, true);
  const remaining = state.slotsLeft;
  const notes = getNotebookFacts(state).length;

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
        e.preventDefault();
        onClose();
      } else if (e.key === '1') {
        e.preventDefault();
        onCalendar();
      } else if (e.key === '2') {
        e.preventDefault();
        onNotebook();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCalendar, onClose, onNotebook]);

  return (
    <div className="overlay desk-menu-overlay">
      <div
        className="desk-menu-panel"
        ref={panel}
        role="dialog"
        aria-label="Your desk"
      >
        <header className="desk-menu-head">
          <div>
            <span className="eyebrow">YOUR DESK</span>
            <h2>What do you need?</h2>
          </div>
          <div className="desk-menu-head-right">
            <span className="desk-menu-count">2 actions</span>
            <button
              className="desk-menu-close"
              type="button"
              aria-label="Close desk menu"
              onClick={onClose}
            >
              ×
            </button>
          </div>
        </header>

        <button
          className="desk-menu-item is-calendar"
          data-autofocus
          onClick={() => {
            playSfx('select');
            onCalendar();
          }}
        >
          <span className="desk-menu-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <rect
                x="3"
                y="4"
                width="18"
                height="16"
                rx="2"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path d="M3 9h18" stroke="currentColor" strokeWidth="2" />
              <path d="M8 2v4M16 2v4" stroke="currentColor" strokeWidth="2" />
              <circle cx="8" cy="13" r="1.4" fill="currentColor" />
              <circle cx="12" cy="13" r="1.4" fill="currentColor" />
              <circle cx="16" cy="13" r="1.4" fill="currentColor" />
            </svg>
          </span>
          <span className="desk-menu-copy">
            <strong>Calendar</strong>
            <small>Book today’s conversations</small>
          </span>
          <span className="desk-menu-badge">
            {remaining > 0 ? `${remaining} left` : 'Done today'}
          </span>
        </button>

        <button
          className="desk-menu-item is-notebook"
          onClick={() => {
            playSfx('select');
            onNotebook();
          }}
        >
          <span className="desk-menu-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path
                d="M3 4.5C6.4 3.3 9.9 4 12.5 6c2.6-2 6.1-2.7 9.5-1.5v13.1c-3.4-1.2-6.9-.5-9.5 1.5-2.6-2-6.1-2.7-9.5-1.5z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path d="M12.5 6v13" stroke="currentColor" strokeWidth="2" />
            </svg>
          </span>
          <span className="desk-menu-copy">
            <strong>Notebook</strong>
            <small>Read what you’ve learned</small>
          </span>
          <span className="desk-menu-badge">
            {notes} {notes === 1 ? 'note' : 'notes'}
          </span>
        </button>

        <p className="desk-menu-hint">
          {showShortcuts ? (
            <>
              Tap a row · <kbd>1</kbd> calendar · <kbd>2</kbd> notebook ·{' '}
              <kbd>Esc</kbd> to close
            </>
          ) : (
            'Tap a row to choose.'
          )}
        </p>
      </div>
    </div>
  );
}
