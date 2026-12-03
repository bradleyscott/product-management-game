import { ACTORS } from '../engine/content';
import { DAY_NAMES, getNextHint, getWip } from '../engine/game';
import type { Card, Column, GameState } from '../engine/types';

interface Props {
  state: GameState;
  onClose: () => void;
  onWork: (cardId: string) => void;
  onMove: (cardId: string, column: Column) => void;
}

const COLUMNS: { key: Column; label: string; sub: string }[] = [
  { key: 'now', label: 'Now', sub: 'the work in flight' },
  { key: 'next', label: 'Next', sub: 'soon, honestly' },
  { key: 'later', label: 'Later', sub: 'the polite graveyard' },
];

const TAG_LABEL: Record<Card['tag'], string> = {
  demo: 'DEMO',
  ops: 'OPS',
  promise: 'PROMISE',
  vision: 'VISION',
};

function ownerName(card: Card): string {
  return card.owner === 'you' ? 'You' : ACTORS[card.owner].name;
}

function CardView({
  card,
  state,
  focus,
  onWork,
  onMove,
}: {
  card: Card;
  state: GameState;
  focus: boolean;
  onWork: (id: string) => void;
  onMove: (id: string, column: Column) => void;
}) {
  const done = card.progress >= card.cost;
  const overdue = !done && card.dueDay < state.day;
  const due = DAY_NAMES[Math.min(card.dueDay - 1, DAY_NAMES.length - 1)];

  return (
    <article
      className={`board-card tag-${card.tag} ${done ? 'is-done' : ''} ${overdue ? 'is-overdue' : ''} ${focus ? 'is-focus' : ''}`}
    >
      <div className="card-top">
        <span className={`tag tag-${card.tag}`}>{TAG_LABEL[card.tag]}</span>
        <span className="card-value">+{card.value}</span>
      </div>
      <h4>{card.title}</h4>
      <div className="card-meta">
        <span>{ownerName(card)}</span>
        <span className={overdue ? 'due overdue' : 'due'}>
          {done ? 'shipped' : `due ${due.slice(0, 3)}`}
        </span>
      </div>
      <div className="pips" aria-label={`${card.progress} of ${card.cost} blocks`}>
        {Array.from({ length: card.cost }).map((_, i) => (
          <span key={i} className={i < card.progress ? 'pip filled' : 'pip'} />
        ))}
        <span className="pip-label">
          {card.progress}/{card.cost} blocks
        </span>
      </div>
      {card.note && <p className="card-note">{card.note}</p>}
      <div className="card-actions">
        {card.column === 'now' && !done && (
          <button className="work-button" onClick={() => onWork(card.id)}>
            Work a block
          </button>
        )}
        {done && <span className="done-label">Shipped ✓</span>}
        {!done && (
          <div className="move-row">
            {COLUMNS.filter((c) => c.key !== card.column).map((c) => (
              <button key={c.key} onClick={() => onMove(card.id, c.key)}>
                → {c.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export function Board({ state, onClose, onWork, onMove }: Props) {
  const wip = getWip(state);
  const hint = getNextHint(state);
  const focusId = hint.cardId;

  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel board-panel" onClick={(e) => e.stopPropagation()}>
        <header className="panel-head">
          <div>
            <div className="eyebrow">THE WALL</div>
            <h2>The board</h2>
            <p className="panel-sub">
              {wip > 3
                ? 'Now is over its limit. Every extra card is a context switch.'
                : 'Now is capped at three. Saying no is a feature.'}
            </p>
          </div>
          <div className="panel-head-right">
            <div className={`wip-big ${wip > 3 ? 'warn' : ''}`}>
              <strong>{wip}</strong>
              <span>/ 3</span>
            </div>
            <button className="close-button" onClick={onClose} aria-label="Close board">
              ✕
            </button>
          </div>
        </header>

        {wip > 3 && (
          <div className="warn-banner">
            WIP limit exceeded. The team is thrashing. Move something out of Now.
          </div>
        )}

        {hint.target === 'board' && (
          <div className="board-next">
            <span className="next-kicker">NEXT</span>
            <span>{hint.title}</span>
            {focusId && <span className="board-next-hint">Highlighted below</span>}
          </div>
        )}

        <div className="board-columns">
          {COLUMNS.map((col) => {
            const cards = state.cards.filter((c) => c.column === col.key);
            return (
              <section key={col.key} className="board-column">
                <div className="column-head">
                  <div>
                    <h3>{col.label}</h3>
                    <span>{col.sub}</span>
                  </div>
                  <span className="column-count">{cards.length}</span>
                </div>
                <div className="column-cards">
                  {cards.length === 0 && (
                    <div className="empty-column">Nothing here. For now.</div>
                  )}
                  {cards.map((card) => (
                    <CardView
                      key={card.id}
                      card={card}
                      state={state}
                      focus={card.id === focusId}
                      onWork={onWork}
                      onMove={onMove}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <footer className="panel-foot">
          <span>Work a block to make progress. Cards in Next and Later do not move themselves.</span>
          <span className="foot-hint desktop-only">Click outside or press B to close.</span>
          <span className="foot-hint touch-only">Tap ✕ to close.</span>
        </footer>
      </div>
    </div>
  );
}
