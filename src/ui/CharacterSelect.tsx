import { useRef, useState } from 'react';
import { PLAYER_AVATARS } from '../engine/content';
import { Portrait } from './Portrait';
import { useDialogFocus } from './useDialogFocus';
import { playSfx } from './audio';

interface Props {
  onConfirm: (name: string, avatarId: string) => void;
}

export function CharacterSelect({ onConfirm }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const [name, setName] = useState('Alex');
  const [avatarId, setAvatarId] = useState(PLAYER_AVATARS[0].id);
  useDialogFocus(panel, true);
  const clean = name.trim().replace(/\s+/g, ' ');
  const canStart = clean.length > 0;

  const start = () => {
    if (!canStart) return;
    playSfx('confirm');
    onConfirm(clean, avatarId);
  };

  return (
    <div className="overlay character-overlay">
      <div
        className="panel character-panel"
        ref={panel}
        role="dialog"
        aria-label="Choose your character"
      >
        <header className="character-head">
          <div className="game-wordmark">TABLE STAKES</div>
          <div className="eyebrow">BEFORE THE WEEK</div>
          <h2>Choose your character.</h2>
          <p className="panel-sub">
            Pick a look and a name. People in the office will use your name.
          </p>
        </header>

        <label className="character-name">
          <span>Your name</span>
          <input
            data-autofocus
            value={name}
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                start();
              }
            }}
            placeholder="Your name"
          />
        </label>

        <div
          className="avatar-grid"
          role="radiogroup"
          aria-label="Choose an avatar"
        >
          {PLAYER_AVATARS.map((avatar) => (
            <button
              key={avatar.id}
              type="button"
              role="radio"
              aria-checked={avatarId === avatar.id}
              className={`avatar-card ${avatarId === avatar.id ? 'is-selected' : ''}`}
              onClick={() => {
                playSfx('select');
                setAvatarId(avatar.id);
              }}
            >
              <Portrait look={avatar.look} />
              <span>{avatar.label}</span>
              {avatarId === avatar.id && <em>Selected</em>}
            </button>
          ))}
        </div>

        <footer className="character-foot">
          <span className="character-hint">Your name appears in dialogue.</span>
          <div className="character-actions">
            <button
              className="primary-button"
              disabled={!canStart}
              onClick={start}
            >
              Start the week →
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
