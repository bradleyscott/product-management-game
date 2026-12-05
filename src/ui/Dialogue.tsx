import { useEffect, useRef, useState } from 'react';
import type { Pending } from '../engine/types';
import { Portrait } from './Portrait';
import { playSfx, playVoice } from './audio';
import { useDialogFocus } from './useDialogFocus';

interface Props {
  pending: Pending;
  showShortcuts: boolean;
  reducedMotion: boolean;
  onChoose: (index: number) => void;
  onLeave: () => void;
}

export function Dialogue({
  pending,
  showShortcuts,
  reducedMotion,
  onChoose,
  onLeave,
}: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [visible, setVisible] = useState(
    reducedMotion ? pending.text.length : 0,
  );
  const done = visible >= pending.text.length;

  useDialogFocus(panel, true);

  useEffect(() => {
    if (reducedMotion) {
      setVisible(pending.text.length);
      return;
    }
    setVisible(0);
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setVisible(index);
      if (index === 1 || index % 3 === 0) playVoice(pending.actor);
      if (index >= pending.text.length) window.clearInterval(timer);
    }, 16);
    return () => window.clearInterval(timer);
  }, [pending.id, pending.text, reducedMotion]);

  useEffect(() => {
    if (confirmLeave) {
      stayRef.current?.focus();
    } else if (done) {
      panel.current?.querySelector<HTMLButtonElement>('.option')?.focus();
    }
  }, [confirmLeave, done]);

  const reveal = () => {
    if (!done) setVisible(pending.text.length);
  };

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
        setConfirmLeave(true);
        return;
      }
      if (!done) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          reveal();
        }
        return;
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= pending.options.length) {
        e.preventDefault();
        playSfx('select');
        onChoose(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, onChoose, pending.options.length]);

  return (
    <div className="overlay dialogue-overlay">
      <div
        className="dialogue"
        ref={panel}
        role="dialog"
        aria-label={`Conversation with ${pending.speaker}`}
      >
        <div className="portrait">
          <Portrait actor={pending.actor} />
        </div>
        <div className="dialogue-main">
          <div className="speaker-row">
            <div className="speaker-avatar">
              <Portrait actor={pending.actor} />
            </div>
            <strong>{pending.speaker}</strong>
            <span className="speaker-role">{pending.role}</span>
            <button
              className="leave-button leave-top"
              onClick={() => {
                playSfx('select');
                setConfirmLeave(true);
              }}
            >
              Leave
            </button>
          </div>
          <p
            className={`dialogue-text ${done ? '' : 'is-typing'}`}
            onClick={reveal}
            aria-label={pending.text}
          >
            {pending.text.slice(0, visible)}
            {!done && <span className="type-cursor">▌</span>}
          </p>

          {done ? (
            <div className="options is-revealed">
              {pending.options.map((option, index) => (
                <button
                  key={`${pending.id}-${index}`}
                  className="option"
                  onClick={() => {
                    playSfx('select');
                    onChoose(index);
                  }}
                >
                  <span className="option-key">
                    {showShortcuts ? index + 1 : '→'}
                  </span>
                  <span className="option-body">
                    <span className="option-label">{option.label}</span>
                    {option.hint && (
                      <span className="option-hint">{option.hint}</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          ) : showShortcuts ? (
            <div className="dialogue-typing">Space to reveal</div>
          ) : null}

          <div className="dialogue-foot">
            <span>{pending.foot ?? 'This conversation spends one slot.'}</span>
            {showShortcuts && (
              <span className="dialogue-slots">
                {done ? '1–5 choose · Esc leave' : 'Space reveal'}
              </span>
            )}
          </div>

          {confirmLeave && (
            <div
              className="confirm-row"
              role="alertdialog"
              aria-label="Leave conversation"
            >
              <p>Leave this conversation? The slot is already spent.</p>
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
                    onLeave();
                  }}
                >
                  Leave
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
