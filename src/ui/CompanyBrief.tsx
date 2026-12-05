import { useEffect, useRef } from 'react';
import { COMPANY_INFO } from '../engine/content';
import { useDialogFocus } from './useDialogFocus';
import { playSfx } from './audio';

interface Props {
  playerName: string;
  onContinue: () => void;
}

const PRE_BRIEF_PROPS = COMPANY_INFO.props.filter(
  (prop) => prop.title === 'One view across every location',
);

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

        <div className="company-customer">
          <span className="eyebrow">THE CUSTOMER</span>
          <p>
            <strong>Cedar &amp; Salt</strong> — forty locations, our biggest
            renewal — is in on Wednesday.
          </p>
        </div>

        <div className="company-props company-props-single">
          {PRE_BRIEF_PROPS.map((prop) => (
            <section key={prop.title}>
              <h3>{prop.title}</h3>
              <p>{prop.body}</p>
            </section>
          ))}
        </div>

        <section className="company-job">
          <div className="company-job-head">
            <div>
              <div className="eyebrow">MONDAY · BEFORE THE BRIEF</div>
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
                Wednesday, 2:30. Cedar &amp; Salt is in the room. You choose how
                to open. They judge whether the product works, whether the data
                is safe, and whether this is one restaurant's problem or forty
                locations.
              </p>
            </div>
          </div>

          <div className="company-goal">
            <div className="eyebrow">THE GOAL</div>
            <p>
              <strong>Keep the renewal.</strong> A good demo earns a pilot. A
              bad one leaves forty locations wondering who else is out there.
            </p>
          </div>
        </section>

        <footer className="company-foot">
          <p>
            {playerName}, you decide who to hear, what the team builds, and what
            you tell Cedar &amp; Salt.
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
