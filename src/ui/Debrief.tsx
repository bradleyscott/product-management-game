import { useEffect, useRef } from 'react';
import type { DebriefData } from '../engine/types';
import { useDialogFocus } from './useDialogFocus';
import { playSfx } from './audio';

interface Props {
  data: DebriefData;
  onContinue: () => void;
}

export function Debrief({ data, onContinue }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, true);

  useEffect(() => {
    if (data.warning) playSfx('warning');
    else if (data.fact) playSfx('fact');
  }, [data.warning, data.fact?.id]);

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
    <div className="overlay debrief-overlay">
      <div
        className="panel debrief-panel"
        ref={panel}
        role="dialog"
        aria-label="Conversation result"
      >
        <div className="eyebrow">AFTER THE CONVERSATION</div>
        <h2>{data.title}</h2>
        <p className="debrief-choice">{data.text}</p>

        {data.fact && (
          <div className="debrief-fact">
            <span className="eyebrow">WHAT YOU LEARNED</span>
            <strong>{data.fact.title}</strong>
            <p>{data.fact.body}</p>
          </div>
        )}

        <div className="debrief-next">
          <span className="eyebrow">NEXT</span>
          <p>{data.next}</p>
        </div>

        <div className="debrief-actions">
          <button
            className="primary-button"
            data-autofocus
            onClick={() => {
              playSfx('select');
              onContinue();
            }}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
