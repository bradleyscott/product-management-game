import { useEffect, useRef, useState } from 'react';
import { ACTORS } from '../engine/content';
import type { GameState } from '../engine/types';
import { Portrait } from './Portrait';
import { playSfx, playVoice } from './audio';
import { useDialogFocus } from './useDialogFocus';

interface Props {
  state: GameState;
  reducedMotion: boolean;
  onStart: () => void;
  showShortcuts: boolean;
}

export function Briefing({
  state,
  reducedMotion,
  onStart,
  showShortcuts,
}: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const fullText = state.briefing.replace(
    /\{name\}/g,
    state.playerName || 'you',
  );
  const [visible, setVisible] = useState(reducedMotion ? fullText.length : 0);
  const done = visible >= fullText.length;
  useDialogFocus(panel, true);
  const dana = ACTORS.dana;

  useEffect(() => {
    if (reducedMotion) {
      setVisible(fullText.length);
      return;
    }
    setVisible(0);
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setVisible(index);
      if (index === 1 || index % 3 === 0) playVoice('dana');
      if (index >= fullText.length) window.clearInterval(timer);
    }, 12);
    return () => window.clearInterval(timer);
  }, [fullText, reducedMotion]);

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
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!done) {
          setVisible(fullText.length);
          return;
        }
        playSfx('confirm');
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, fullText.length, onStart]);

  return (
    <div className="overlay dialogue-overlay briefing-overlay">
      <div
        className="dialogue briefing-dialogue"
        ref={panel}
        role="dialog"
        aria-label="Dana's brief"
        tabIndex={-1}
        data-autofocus
      >
        <div className="portrait">
          <Portrait actor="dana" />
        </div>
        <div className="dialogue-main">
          <div className="eyebrow">MONDAY · THE BRIEF</div>
          <h2 className="briefing-title">Cedar &amp; Salt is Wednesday.</h2>
          <div className="speaker-row">
            <div className="speaker-avatar">
              <Portrait actor="dana" />
            </div>
            <strong>{dana.name}</strong>
            <span className="speaker-role">{dana.role}</span>
            <span className="final-chip">BRIEFING</span>
          </div>
          <p
            className={`dialogue-text briefing-copy ${done ? '' : 'is-typing'}`}
            onClick={() => setVisible(fullText.length)}
            aria-label={fullText}
          >
            {fullText.slice(0, visible)}
            {!done && <span className="type-cursor">▌</span>}
          </p>
          <div className="briefing-rules">
            <div>
              <strong>2</strong>
              <span>conversations today</span>
            </div>
            <div>
              <strong>1</strong>
              <span>team focus today</span>
            </div>
            <div>
              <strong>3</strong>
              <span>days to the demo</span>
            </div>
          </div>
          <div className="briefing-actions">
            <span className="briefing-hint">
              {done
                ? showShortcuts
                  ? 'No slot spent · Enter to start · ? for shortcuts'
                  : 'No slot spent'
                : 'Dana is still talking…'}
            </span>
            {done && (
              <button
                className="primary-button briefing-start"
                onClick={() => {
                  playSfx('confirm');
                  onStart();
                }}
              >
                Start Monday →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
