import { useRef } from 'react';
import { useDialogFocus } from './useDialogFocus';

interface Props {
  onClose: () => void;
}

export function Help({ onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, true);
  return (
    <div className="overlay help-overlay" onClick={onClose}>
      <div
        className="panel help-panel"
        ref={panel}
        role="dialog"
        aria-label="Keyboard shortcuts"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="eyebrow">KEYBOARD</div>
        <h2>Shortcuts</h2>
        <dl className="help-list">
          <div>
            <dt>1–5</dt>
            <dd>Choose a person, option or work card</dd>
          </div>
          <div>
            <dt>Up / Down</dt>
            <dd>Move focus in a list</dd>
          </div>
          <div>
            <dt>Enter</dt>
            <dd>Open, talk or confirm</dd>
          </div>
          <div>
            <dt>Space</dt>
            <dd>Continue or skip a transition</dd>
          </div>
          <div>
            <dt>Esc</dt>
            <dd>Back, leave, or close a confirm</dd>
          </div>
          <div>
            <dt>C</dt>
            <dd>Commit the team on the work screen</dd>
          </div>
          <div>
            <dt>M</dt>
            <dd>Mute or unmute all sound</dd>
          </div>
          <div>
            <dt>?</dt>
            <dd>Show this help</dd>
          </div>
        </dl>
        <p className="help-note">
          Shortcuts never fire while typing. Committing the team always takes a
          second confirmation.
        </p>
        <button className="primary-button" data-autofocus onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
