import { useEffect } from 'react';
import { ACTORS } from '../engine/content';
import type { Pending } from '../engine/types';

interface Props {
  pending: Pending;
  onChoose: (index: number) => void;
  onLeave?: () => void;
}

export function Dialogue({ pending, onChoose, onLeave }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onLeave) {
        e.preventDefault();
        onLeave();
        return;
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= pending.options.length) {
        e.preventDefault();
        onChoose(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending, onChoose, onLeave]);

  const actor =
    pending.actor !== 'you' ? ACTORS[pending.actor] : null;
  const color = actor?.color ?? '#e6d3a3';
  const initials =
    pending.actor === 'you'
      ? 'YOU'
      : pending.speaker
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();

  return (
    <div className="dialogue-layer">
      <div className={`dialogue ${pending.slack ? 'is-slack' : ''}`}>
        <div className="portrait" style={{ background: color }}>
          <span>{initials}</span>
        </div>
        <div className="dialogue-main">
          <div className="speaker-row">
            <strong>{pending.speaker}</strong>
            <span className="speaker-role">{pending.role}</span>
            {pending.slack && <span className="slack-chip">SLACK · #product</span>}
            {pending.id === 'demo' && <span className="final-chip">THE DEMO</span>}
            {onLeave && (
              <button
                className="leave-button leave-top"
                onClick={onLeave}
                aria-label="Leave this conversation for now"
              >
                Leave for now
              </button>
            )}
          </div>
          <p className="dialogue-text">{pending.text}</p>
          <div className="options">
            {pending.options.map((opt, i) => (
              <button
                key={`${pending.id}-${i}`}
                className="option"
                onClick={() => onChoose(i)}
              >
                <span className="option-key">{i + 1}</span>
                <span className="option-body">
                  <span className="option-label">{opt.label}</span>
                  {opt.hint && <span className="option-hint">{opt.hint}</span>}
                </span>
              </button>
            ))}
          </div>
          <div className="dialogue-foot">
            <span>
              {pending.id === 'demo'
                ? 'The room is waiting.'
                : pending.costsBlock
                  ? 'This conversation costs a time block. You can leave and come back before choosing.'
                  : 'No time cost.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
