import { useState } from 'react';
import { shareText } from '../engine/score';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  onRestart: () => void;
}

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: number | string;
  color?: string;
}) {
  return (
    <div className="ending-stat">
      <span>{label}</span>
      <strong style={color ? { color } : undefined}>{value}</strong>
    </div>
  );
}

export function Ending({ state, onRestart }: Props) {
  const [copied, setCopied] = useState(false);
  const o = state.outcome;
  if (!o) return null;

  const impact = state.cards
    .filter(
      (c) =>
        (c.tag === 'demo' || c.tag === 'vision') && c.progress >= c.cost,
    )
    .reduce((sum, c) => sum + c.value, 0);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareText(state));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="ending-layer">
      <div className="ending-glow" />
      <div className={`ending grade-${o.grade}`}>
        <div className="ending-top">
          <div>
            <div className="eyebrow">END OF THE WEEK</div>
            <div className="ending-archetype">{o.archetype}</div>
            <h1>{o.headline}</h1>
          </div>
          <div className={`grade-badge grade-${o.grade}`}>
            <span>WEEK</span>
            <strong>{o.grade}</strong>
            <span>{o.score}</span>
          </div>
        </div>

        <p className="ending-demo">{o.demoLine}</p>

        <div className="ending-stats">
          <Stat label="Impact shipped" value={`+${impact}`} color="#f2c15c" />
          <Stat label="Team trust" value={Math.round(state.meters.team)} color="#6fb7a5" />
          <Stat label="Customer trust" value={Math.round(state.meters.customer)} color="#f2a65a" />
          <Stat label="Exec trust" value={Math.round(state.meters.exec)} color="#9d8ce0" />
          <Stat label="Energy" value={Math.round(state.meters.energy)} color="#8fd06f" />
          <Stat label="Risk" value={Math.round(state.risk)} color={state.risk > 50 ? '#e8788a' : '#c9d6d0'} />
        </div>

        <div className="retro">
          <div className="retro-head">
            <div>
              <div className="eyebrow">THE RETRO</div>
              <h2>What the room actually thought</h2>
            </div>
            <span className="retro-sub">generated from how you played</span>
          </div>
          <div className="retro-list">
            {o.retro.map((r) => (
              <article key={r.actor} className="retro-line">
                <div className="retro-avatar">{r.actor[0]}</div>
                <div>
                  <div className="retro-name">
                    {r.actor} <span>{r.role}</span>
                  </div>
                  <p>“{r.line}”</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="lessons">
          <div className="eyebrow">WHAT YOU LEARNED</div>
          <ul>
            {o.lessons.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>

        <div className="ending-actions">
          <button className="primary-button" onClick={onRestart}>
            Run it back
          </button>
          <button className="secondary-button" onClick={copy}>
            {copied ? 'Copied' : 'Copy result'}
          </button>
          <span className="ending-seed">seed {state.seed}</span>
        </div>

        <p className="ending-foot">
          Different seeds change the costs, the customers, and what the room wants.
          The lesson is usually the same.
        </p>
      </div>
    </div>
  );
}
