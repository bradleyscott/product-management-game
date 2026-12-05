import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
}

export function DemoRunway({ state }: Props) {
  const progress = Math.min(Math.max(state.day, 1), 3);
  const percent = (progress / 3) * 100;
  const when = state.day === 3 ? 'today · 2:30' : 'Wed · 2:30';
  const caption = state.day === 3 ? 'Demo day' : `Day ${state.day} of 3`;

  return (
    <div className="demo-runway">
      <div className="runway-head">
        <span className="runway-label">Cedar &amp; Salt</span>
        <span className="runway-when">{when}</span>
      </div>
      <div
        className="runway-meter"
        role="progressbar"
        aria-label={`Cedar & Salt demo Wednesday at 2:30, ${caption}`}
        aria-valuemin={0}
        aria-valuemax={3}
        aria-valuenow={progress}
        aria-valuetext={caption}
      >
        <span className="runway-fill" style={{ width: `${percent}%` }} />
      </div>
      <span className="runway-caption">{caption}</span>
    </div>
  );
}
