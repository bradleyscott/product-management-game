import { useEffect, useRef } from 'react';
import { COMPANY_INFO } from '../engine/content';
import { useDialogFocus } from './useDialogFocus';
import { playSfx } from './audio';

interface Props {
  playerName: string;
  onContinue: () => void;
}

export function CompanyBrief({ playerName, onContinue }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const fired = useRef(false);
  useDialogFocus(panel, true);

  const go = () => {
    if (fired.current) return;
    fired.current = true;
    playSfx('confirm');
    onContinue();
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
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  return (
    <div className="overlay company-overlay">
      <div
        className="panel company-panel"
        ref={panel}
        role="dialog"
        aria-label="About Northlight and your job"
        tabIndex={-1}
        data-autofocus
      >
        <header className="company-head">
          <div className="company-wordmark">NORTHLIGHT</div>
          <div className="eyebrow">THE COMPANY</div>
          <p className="company-product">
            {COMPANY_INFO.descriptor}. {COMPANY_INFO.product}
          </p>
        </header>

        <section className="company-job">
          <div className="company-job-head">
            <div>
              <h2>You are the PM.</h2>
              <p className="company-job-sub">This is your job.</p>
            </div>
          </div>

          <div className="company-steps">
            <div className="company-step">
              <div className="company-step-top">
                <span className="company-step-num">1</span>
                <h3>Talk to people</h3>
              </div>
              <p>
                Every day you choose who to talk to. People know what the brief
                does not: what is happening, what can be built, what the
                customer needs, and what the rules allow. You cannot hear
                everyone, so choose.
              </p>
            </div>
            <div className="company-step">
              <div className="company-step-top">
                <span className="company-step-num">2</span>
                <h3>Pick the team's focus</h3>
              </div>
              <p>
                What you learn should change what you build. After the
                conversations, commit the team to one day of work: one full-day
                task, two half-day tasks, or one multi-day focus. That work is
                what you show on Wednesday.
              </p>
            </div>
            <div className="company-step">
              <div className="company-step-top">
                <span className="company-step-num">3</span>
                <h3>Show the demo</h3>
              </div>
              <p>
                Wednesday. You choose how to open the demo for an important
                customer. They judge whether the product works, whether the data
                is safe, and whether it solves the problem they actually have.
                Dana will give you the details next.
              </p>
            </div>
          </div>
        </section>

        <footer className="company-foot">
          <p>
            {playerName}, you decide who to hear, what the team builds, and what
            you tell the customer.
          </p>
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
