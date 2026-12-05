import { useEffect, useRef, useState } from 'react';
import type { ResponseData } from '../engine/types';
import { Portrait } from './Portrait';
import { playSfx, playVoice } from './audio';
import { useDialogFocus } from './useDialogFocus';

interface Props {
  data: ResponseData;
  reducedMotion: boolean;
  onContinue: () => void;
}

export function Response({ data, reducedMotion, onContinue }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(reducedMotion ? data.text.length : 0);
  const done = visible >= data.text.length;
  useDialogFocus(panel, true);

  useEffect(() => {
    if (reducedMotion) {
      setVisible(data.text.length);
      return;
    }
    setVisible(0);
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setVisible(index);
      if (index === 1 || index % 3 === 0) playVoice(data.actor);
      if (index >= data.text.length) window.clearInterval(timer);
    }, 16);
    return () => window.clearInterval(timer);
  }, [data.text, reducedMotion]);

  useEffect(() => {
    if (done) {
      panel.current
        ?.querySelector<HTMLButtonElement>('.dialogue-continue')
        ?.focus();
    }
  }, [done]);

  const reveal = () => {
    if (!done) setVisible(data.text.length);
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
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (done) {
          playSfx('confirm');
          onContinue();
        } else {
          reveal();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, onContinue]);

  return (
    <div className="overlay dialogue-overlay">
      <div
        className="dialogue response-dialogue"
        ref={panel}
        role="dialog"
        aria-label={`${data.speaker}'s answer`}
      >
        <div className="portrait">
          <Portrait actor={data.actor} />
        </div>
        <div className="dialogue-main">
          <div className="speaker-row">
            <div className="speaker-avatar">
              <Portrait actor={data.actor} />
            </div>
            <strong>{data.speaker}</strong>
            <span className="speaker-role">{data.role}</span>
            <span className="slack-chip">ANSWER</span>
          </div>
          <p
            className={`dialogue-text ${done ? '' : 'is-typing'}`}
            onClick={reveal}
            aria-label={data.text}
          >
            {data.text.slice(0, visible)}
            {!done && <span className="type-cursor">▌</span>}
          </p>
          {done ? (
            <div className="response-actions">
              <button
                className="primary-button dialogue-continue"
                onClick={() => {
                  playSfx('confirm');
                  onContinue();
                }}
              >
                Continue
              </button>
            </div>
          ) : null}
          <div className="dialogue-foot">
            <span>The conversation continues.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
