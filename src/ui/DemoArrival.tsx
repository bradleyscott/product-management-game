import { useRef } from 'react';
import { useDialogFocus } from './useDialogFocus';
import { useSurfaceKeys } from './useSurfaceKeys';
import { playSfx } from './audio';

interface Props {
  onEnter: () => void;
}

export function DemoArrival({ onEnter }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const fired = useRef(false);
  useDialogFocus(panel, true);

  const go = () => {
    if (fired.current) return;
    fired.current = true;
    playSfx('confirm');
    onEnter();
  };

  useSurfaceKeys((e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
      e.preventDefault();
      go();
    }
  });

  return (
    <div className="arrival-layer">
      <div className="arrival-vignette" />
      <div className="arrival-sweep" />
      <div
        className="arrival-card paper-panel"
        ref={panel}
        role="dialog"
        aria-label="Cedar and Salt arrives"
      >
        <div className="arrival-brand">
          CEDAR <span>&</span> SALT
        </div>
        <div className="arrival-company">HOSPITALITY · THE WHARF</div>
        <div className="arrival-time">WEDNESDAY · 2:30</div>
        <h2>The room is filling.</h2>
        <div className="arrival-people">
          <span>OPS DIRECTOR</span>
          <span>FLAGSHIP GM</span>
          <span>DANA</span>
          <span>MARCUS</span>
        </div>
        <div className="arrival-actions">
          <button className="primary-button" data-autofocus onClick={go}>
            Join the meeting →
          </button>
        </div>
      </div>
    </div>
  );
}
