import { useRef } from 'react';
import { COMPANY_INFO } from '../engine/content';
import { useDialogFocus } from './useDialogFocus';
import { useSurfaceKeys } from './useSurfaceKeys';
import { playSfx } from './audio';

interface Props {
  onContinue: () => void;
}

export function CompanyBrief({ onContinue }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const fired = useRef(false);
  useDialogFocus(panel, true);

  const go = () => {
    if (fired.current) return;
    fired.current = true;
    playSfx('confirm');
    onContinue();
  };

  useSurfaceKeys((e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      go();
    }
  });

  return (
    <div className="overlay company-overlay">
      <div
        className="panel company-panel paper-panel"
        ref={panel}
        role="dialog"
        aria-label="About Northlight and your job"
        tabIndex={-1}
        data-autofocus
      >
        <header className="company-head">
          <div className="company-wordmark">NORTHLIGHT</div>
          <p className="company-product">{COMPANY_INFO.descriptor}.</p>
        </header>

        <section className="company-job">
          <div className="company-job-head">
            <div>
              <h2>You are the PM.</h2>
            </div>
          </div>

          <div className="company-steps">
            <div className="company-step">
              <div className="company-step-top">
                <span className="company-step-num">1</span>
                <h3>Talk to people</h3>
              </div>
              <p>Choose who gets your time.</p>
            </div>
            <div className="company-step">
              <div className="company-step-top">
                <span className="company-step-num">2</span>
                <h3>Pick the team's focus</h3>
              </div>
              <p>Commit one day of work.</p>
            </div>
            <div className="company-step">
              <div className="company-step-top">
                <span className="company-step-num">3</span>
                <h3>Show the demo</h3>
              </div>
              <p>Show the room what you learned.</p>
            </div>
          </div>
        </section>

        <footer className="company-foot">
          <div className="company-actions">
            <button className="primary-button" onClick={go}>
              Meet Dana →
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
