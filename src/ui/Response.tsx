import { useEffect, useRef } from 'react';
import type { ResponseData } from '../engine/types';
import { Portrait } from './Portrait';
import { playSfx, playVoice } from './audio';
import { useDialogFocus } from './useDialogFocus';
import { useSurfaceKeys } from './useSurfaceKeys';
import { useTypewriter } from './useTypewriter';

interface Props {
  data: ResponseData;
  reducedMotion: boolean;
  onContinue: () => void;
}

export function Response({ data, reducedMotion, onContinue }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const { visible, done, reveal } = useTypewriter(data.text, {
    reducedMotion,
    resetKey: data.text,
    onCharacter: (index) => {
      if (index === 1 || index % 3 === 0) playVoice(data.actor);
    },
  });
  useDialogFocus(panel, true);

  useEffect(() => {
    if (done) {
      panel.current
        ?.querySelector<HTMLButtonElement>('.dialogue-continue')
        ?.focus();
    }
  }, [done]);

  useSurfaceKeys((e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (done) {
        playSfx('confirm');
        onContinue();
      } else {
        reveal();
      }
    }
  });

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
        </div>
      </div>
    </div>
  );
}
