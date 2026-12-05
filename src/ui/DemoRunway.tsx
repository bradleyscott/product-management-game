import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
}

const DAYS = [
  { day: 1, label: 'MON' },
  { day: 2, label: 'TUE' },
  { day: 3, label: 'WED 2:30' },
];

export function DemoRunway({ state }: Props) {
  const demoIsHappening =
    state.phase === 'arrival' ||
    state.phase === 'demo' ||
    state.phase === 'ended';
  const daysLeft = 3 - state.day;
  let meta: string;
  if (demoIsHappening) {
    meta = 'The room is filling';
  } else if (state.phase === 'work' && state.day === 2) {
    meta = 'Last team focus before the demo';
  } else if (state.phase === 'work' && state.day === 1) {
    meta = 'One more work day after this';
  } else if (state.day < 3) {
    meta = `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to Cedar & Salt`;
  } else {
    meta = `${state.slotsLeft} ${
      state.slotsLeft === 1 ? 'conversation' : 'conversations'
    } before the room fills`;
  }

  return (
    <div
      className="demo-runway"
      aria-label={`Day ${state.day} of 3. Cedar & Salt demo Wednesday at 2:30. ${meta}`}
    >
      <div className="runway-days">
        {DAYS.map((d) => (
          <span
            key={d.day}
            className={`runway-day ${d.day < state.day ? 'past' : ''} ${
              d.day === state.day ? 'current' : ''
            } ${d.day === 3 ? 'demo' : ''}`}
          >
            {d.label}
          </span>
        ))}
      </div>
      <span className="runway-meta">{meta}</span>
    </div>
  );
}
