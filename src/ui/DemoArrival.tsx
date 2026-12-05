import { useEffect, useRef } from 'react';
import { useDialogFocus } from './useDialogFocus';
import { playSfx } from './audio';

interface Props {
  showShortcuts: boolean;
  onEnter: () => void;
}

export function DemoArrival({ showShortcuts, onEnter }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const fired = useRef(false);
  useDialogFocus(panel, true);

  const go = () => {
    if (fired.current) return;
    fired.current = true;
    playSfx('confirm');
    onEnter();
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
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  return (
    <div className="arrival-layer">
      <div className="arrival-vignette" />
      <div className="arrival-sweep" />
      <div
        className="arrival-card"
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
        <p>
          The ops director opens a notebook. The flagship front desk lead is at
          the back. Dana and Marcus are already seated.
        </p>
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
          {showShortcuts && (
            <span className="arrival-hint">Enter to continue</span>
          )}
        </div>
      </div>
    </div>
  );
}
