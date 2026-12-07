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
            <dt>W A S D / click</dt>
            <dd>Walk the office</dd>
          </div>
          <div>
            <dt>E</dt>
            <dd>Talk, say hi, or open the calendar at your desk</dd>
          </div>
          <div>
            <dt>1–3</dt>
            <dd>Add a request while the calendar is open</dd>
          </div>
          <div>
            <dt>1–5</dt>
            <dd>Choose a dialogue option or work card</dd>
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
            <dd>Close the calendar, go back, or leave</dd>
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
          Your day has two conversation slots. Book them at your desk. Only
          people on the calendar have a real conversation; everyone else is
          office chat. Shortcuts never fire while typing.
        </p>
        <button className="primary-button" data-autofocus onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
