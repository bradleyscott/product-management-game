import { useRef } from 'react';
import { ACTORS } from '../engine/content';
import type { GameState } from '../engine/types';
import { Portrait } from './Portrait';
import { playSfx, playVoice } from './audio';
import { useDialogFocus } from './useDialogFocus';
import { useSurfaceKeys } from './useSurfaceKeys';
import { useTypewriter } from './useTypewriter';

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
  const { visible, done, reveal } = useTypewriter(fullText, {
    reducedMotion,
    ms: 12,
    onCharacter: (index) => {
      if (index === 1 || index % 3 === 0) playVoice('dana');
    },
  });
  useDialogFocus(panel, true);
  const dana = ACTORS.dana;

  useSurfaceKeys((e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!done) {
        reveal();
        return;
      }
      playSfx('confirm');
      onStart();
    }
  });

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
            onClick={reveal}
            aria-label={fullText}
          >
            {fullText.slice(0, visible)}
            {!done && <span className="type-cursor">▌</span>}
          </p>
          {done && (
            <div className="briefing-actions">
              <span className="briefing-hint">
                {showShortcuts
                  ? 'No slot spent · Enter to start · ? for shortcuts'
                  : 'No slot spent'}
              </span>
              <button
                className="primary-button briefing-start"
                onClick={() => {
                  playSfx('confirm');
                  onStart();
                }}
              >
                Start Monday →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
