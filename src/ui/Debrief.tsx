import type { NextHint } from '../engine/game';

export interface DebriefDelta {
  label: string;
  value: string;
  tone: 'good' | 'bad' | 'neutral';
}

export interface DebriefData {
  speaker: string;
  cancelled: boolean;
  dayEnded: boolean;
  deltas: DebriefDelta[];
  cards: string[];
  removedCards: string[];
  facts: string[];
  next: NextHint;
}

interface Props {
  data: DebriefData;
  onClose: () => void;
}

export function Debrief({ data, onClose }: Props) {
  const changed =
    data.deltas.length > 0 ||
    data.cards.length > 0 ||
    data.removedCards.length > 0 ||
    data.facts.length > 0;

  return (
    <div className="overlay debrief-overlay" onClick={onClose}>
      <div
        className="panel debrief-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="debrief-head">
          <div>
            <div className="eyebrow">AFTER THE CONVERSATION</div>
            <h2>
              {data.cancelled
                ? 'You stepped away.'
                : data.dayEnded
                  ? 'The day ended.'
                  : `After ${data.speaker}.`}
            </h2>
            <p className="panel-sub">
              {data.cancelled
                ? 'The time block is spent. You can come back, but hearing them out again costs another block.'
                : data.dayEnded
                  ? `After ${data.speaker}. Here is what carried over, and what is worth doing next.`
                  : 'Here is what moved, and what is worth doing next.'}
            </p>
          </div>
          <button
            className="close-button"
            onClick={onClose}
            aria-label="Close debrief"
          >
            ✕
          </button>
        </header>

        {changed ? (
          <>
            {data.deltas.length > 0 && (
              <div className="debrief-deltas">
                {data.deltas.map((d) => (
                  <span key={d.label} className={`delta-chip delta-${d.tone}`}>
                    <span>{d.label}</span>
                    <strong>{d.value}</strong>
                  </span>
                ))}
              </div>
            )}

            {(data.cards.length > 0 ||
              data.removedCards.length > 0 ||
              data.facts.length > 0) && (
              <div className="debrief-list">
                {data.cards.map((c) => (
                  <div key={`card-${c}`} className="debrief-item">
                    <span className="debrief-dot dot-card" />
                    <span>
                      <strong>New card</strong> {c}
                    </span>
                  </div>
                ))}
                {data.removedCards.map((c) => (
                  <div key={`remove-${c}`} className="debrief-item">
                    <span className="debrief-dot dot-remove" />
                    <span>
                      <strong>Card removed</strong> {c}
                    </span>
                  </div>
                ))}
                {data.facts.map((f) => (
                  <div key={`fact-${f}`} className="debrief-item">
                    <span className="debrief-dot dot-fact" />
                    <span>
                      <strong>Notebook</strong> {f}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="debrief-empty">
            {data.cancelled
              ? 'The block is committed. You heard them out, even if you did not answer.'
              : 'Nothing changed, except the clock.'}
          </div>
        )}

        <div className="debrief-next">
          <div className="eyebrow">NEXT</div>
          <h3>{data.next.title}</h3>
          <p>{data.next.body}</p>
        </div>

        <div className="debrief-actions">
          <button className="primary-button" onClick={onClose}>
            Got it
          </button>
          <span className="debrief-hint">The board button pulses when the next step is on the board.</span>
        </div>
      </div>
    </div>
  );
}
