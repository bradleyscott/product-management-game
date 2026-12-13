import type { ReactNode } from 'react';
import { getDayName } from '../engine/game';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  children?: ReactNode;
}

interface ClockTime {
  day: string;
  hours: number;
  minutes: number;
}

function clockTime(state: GameState): ClockTime {
  const day = getDayName(state.day).slice(0, 3).toUpperCase();
  const completed = Math.max(0, state.slotsTotal - state.slotsLeft);

  if (state.phase === 'brief') return { day, hours: 9, minutes: 0 };
  if (state.phase === 'arrival' || state.phase === 'demo') {
    return { day: 'WED', hours: 14, minutes: 30 };
  }
  if (state.phase === 'work') return { day, hours: 16, minutes: 30 };
  if (state.phase === 'recap') return { day, hours: 18, minutes: 0 };
  if (state.phase === 'ended') return { day, hours: 18, minutes: 0 };
  if (state.phase === 'hub' && state.slotsLeft <= 0) {
    return { day, hours: 16, minutes: 30 };
  }

  const hours = completed === 0 ? 10 : completed === 1 ? 11.5 : 14.5;
  return {
    day,
    hours: Math.floor(hours),
    minutes: Math.round((hours % 1) * 60),
  };
}

function timeLabel({ hours, minutes }: ClockTime): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function StatusBar({ state, children }: Props) {
  const time = clockTime(state);
  const label = timeLabel(time);
  const demo = state.day === 3 ? 'Demo 2:30' : 'Wed 2:30';
  const talks =
    state.phase === 'hub' && state.slotsLeft > 0
      ? `${state.slotsLeft} left`
      : null;
  const hourAngle = (time.hours % 12) * 30 + time.minutes * 0.5;
  const minuteAngle = time.minutes * 6;
  const description = [
    `${getDayName(state.day)} ${label}`,
    talks ? `${state.slotsLeft} conversations left` : null,
    `Cedar & Salt demo Wednesday at 2:30`,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <div className="status-row">
      <div
        className="sim-clock"
        role="group"
        aria-label={description}
        title={description}
      >
        <span className="sim-clock-face" aria-hidden="true">
          <i
            className="sim-clock-hand is-hour"
            style={{ transform: `rotate(${hourAngle}deg)` }}
          />
          <i
            className="sim-clock-hand is-minute"
            style={{ transform: `rotate(${minuteAngle}deg)` }}
          />
          <i className="sim-clock-pin" />
        </span>
        <span className="sim-clock-copy">
          <strong className="sim-clock-time">
            <span>{time.day}</span>
            {label}
          </strong>
          <span className="sim-clock-meta">
            {talks && <span>{talks} · </span>}
            <span>{demo}</span>
          </span>
        </span>
        <span className="sim-clock-week" aria-hidden="true">
          {[1, 2, 3].map((day) => (
            <i key={day} className={day <= state.day ? 'is-on' : ''} />
          ))}
        </span>
      </div>
      {children}
    </div>
  );
}
