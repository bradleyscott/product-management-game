import { getNextHint, getTimeLabel, getWip } from '../engine/game';
import type { GameState, Meter } from '../engine/types';

interface Props {
  state: GameState;
  onBoard: () => void;
  onNotebook: () => void;
}

const METER_META: { key: Meter; label: string; color: string }[] = [
  { key: 'team', label: 'TEAM', color: '#6fb7a5' },
  { key: 'customer', label: 'CUSTOMER', color: '#f2a65a' },
  { key: 'exec', label: 'EXEC', color: '#9d8ce0' },
  { key: 'energy', label: 'ENERGY', color: '#8fd06f' },
];

function MeterBar({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="meter">
      <div className="meter-head">
        <span>{label}</span>
        <span className="meter-value">{Math.round(value)}</span>
      </div>
      <div className="meter-track">
        <div
          className="meter-fill"
          style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }}
        />
      </div>
    </div>
  );
}

export function Hud({ state, onBoard, onNotebook }: Props) {
  const wip = getWip(state);
  const hint = getNextHint(state);
  const risk = state.riskRevealed ? Math.round(state.risk) : null;
  const riskClass =
    risk === null ? 'unknown' : risk > 55 ? 'high' : risk > 35 ? 'mid' : 'low';
  const blocksLeft =
    state.day === 3
      ? Math.max(0, 4 - state.block)
      : Math.max(0, 5 - state.block);

  return (
    <>
      <div className="hud-top">
        <div className="brand-block">
          <div className="brand">SHIP<span>IT</span></div>
          <div className="brand-sub">A WEEK IN PRODUCT</div>
        </div>
        <div className="clock-block">
          <div className="clock-line">
            <div className="clock">{getTimeLabel(state)}</div>
            <div className="demo-tag">
              {state.day === 3 ? 'DEMO TODAY · 16:30' : 'DEMO · WED 16:30'}
            </div>
          </div>
          <div className="objective">
            <span className="next-kicker">NEXT</span>
            {hint.title}
          </div>
          <div className="clock-sub">
            {state.ended
              ? 'The week is over.'
              : state.day === 3
                ? blocksLeft > 0
                  ? `${blocksLeft} blocks until the demo`
                  : 'The demo is starting'
                : `${blocksLeft} ${blocksLeft === 1 ? 'block' : 'blocks'} left today`}
          </div>
          {!state.ended && hint.target === 'board' && (
            <button className="hint-board-button" onClick={onBoard}>
              Open the board <span>→</span>
            </button>
          )}
        </div>
        <div className="meters">
          {METER_META.map((m) => (
            <MeterBar
              key={m.key}
              label={m.label}
              value={state.meters[m.key]}
              color={m.color}
            />
          ))}
          <div className={`risk risk-${riskClass}`}>
            <div className="risk-head">
              <span>RISK</span>
              <span>{risk === null ? '??' : risk}</span>
            </div>
            <div className="risk-track">
              <div
                className="risk-fill"
                style={{ width: `${risk ?? 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="hud-actions">
        <button
          className={`hud-button ${hint.target === 'board' ? 'attention' : ''}`}
          onClick={onBoard}
        >
          <span className="hud-button-key">B</span>
          <span>Board</span>
          <span className={`wip-pill ${wip > 3 ? 'warn' : ''}`}>{wip}/3</span>
        </button>
        <button className="hud-button" onClick={onNotebook}>
          <span className="hud-button-key">N</span>
          <span>Notebook</span>
        </button>
      </div>

      <div className="hud-footer">
        <span>WASD / click to move</span>
        <span>·</span>
        <span>E interact</span>
        <span>·</span>
        <span>B board</span>
        <span>·</span>
        <span>N notebook</span>
        <span className="seed">seed {state.seed}</span>
      </div>
    </>
  );
}
