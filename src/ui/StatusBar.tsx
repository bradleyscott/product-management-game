import { getDayName } from '../engine/game';
import type { GameState } from '../engine/types';
import { DemoRunway } from './DemoRunway';

interface Props {
  state: GameState;
}

export function StatusBar({ state }: Props) {
  return (
    <div className="status-bar">
      <div className="status-day">
        <span className="eyebrow">TODAY</span>
        <strong>{getDayName(state.day)}</strong>
      </div>
      {state.phase === 'hub' && (
        <div className="status-slots">
          <span className="eyebrow">CONVERSATIONS</span>
          <strong>
            {state.slotsLeft}
            <em>/{state.slotsTotal}</em>
          </strong>
          <span>before sunset</span>
        </div>
      )}
      <DemoRunway state={state} />
    </div>
  );
}
