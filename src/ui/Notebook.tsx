import { BLOCK_TIMES, DAY_NAMES } from '../engine/game';
import { FACT_INFO, FIELD_NOTES } from '../engine/content';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  onClose: () => void;
}

export function Notebook({ state, onClose }: Props) {
  const facts = Object.keys(state.facts)
    .filter((id) => FACT_INFO[id])
    .map((id) => ({ id, ...FACT_INFO[id] }));

  const looseEnds = state.cards.filter(
    (c) =>
      c.progress < c.cost &&
      (c.tag === 'promise' || c.dueDay <= state.day + 1),
  );

  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel notebook-panel" onClick={(e) => e.stopPropagation()}>
        <header className="panel-head">
          <div>
            <div className="eyebrow">YOUR NOTES</div>
            <h2>Notebook</h2>
            <p className="panel-sub">
              What you know, what you promised, and what you are still pretending not to know.
            </p>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Close notebook">
            ✕
          </button>
        </header>

        <div className="legend">
          <span>
            <i className="legend-mark bang">!</i> next recommended
          </span>
          <span>
            <i className="legend-mark dot">•</i> has something to say
          </span>
          <span>
            <i className="legend-mark ellipsis">…</i> nothing new
          </span>
          <span>
            <i className="legend-mark board">BOARD</i> work waiting
          </span>
        </div>

        <div className="notebook-grid">
          <section>
            <div className="notebook-section-head">
              <h3>Facts</h3>
              <span>{facts.length}</span>
            </div>
            {facts.length === 0 && (
              <p className="empty-note">
                Nothing yet. Talk to people. Ask a second question.
              </p>
            )}
            <div className="fact-list">
              {facts.map((f) => (
                <article key={f.id} className="fact">
                  <h4>{f.title}</h4>
                  <p>{f.body}</p>
                </article>
              ))}
            </div>
          </section>

          <section>
            <div className="notebook-section-head">
              <h3>Loose ends</h3>
              <span>{looseEnds.length}</span>
            </div>
            {looseEnds.length === 0 && (
              <p className="empty-note">Nothing hanging over you. Enjoy it.</p>
            )}
            <div className="loose-list">
              {looseEnds.map((c) => (
                <div key={c.id} className="loose-item">
                  <span className={`loose-dot tag-${c.tag}`} />
                  <div>
                    <strong>{c.title}</strong>
                    <span>
                      {c.progress}/{c.cost} blocks · due{' '}
                      {DAY_NAMES[Math.min(c.dueDay - 1, DAY_NAMES.length - 1)]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="recent">
            <div className="notebook-section-head">
              <h3>Recently</h3>
              <span>the week so far</span>
            </div>
            <div className="recent-list">
              {state.log
                .slice(-8)
                .reverse()
                .map((l) => (
                  <div key={l.id} className={`recent-item tone-${l.tone}`}>
                    <span className="recent-time">
                      {DAY_NAMES[Math.min(l.day - 1, DAY_NAMES.length - 1)].slice(0, 3)} ·{' '}
                      {BLOCK_TIMES[Math.min(l.block, BLOCK_TIMES.length - 1)]}
                    </span>
                    <p>{l.text}</p>
                  </div>
                ))}
            </div>
          </section>

          <section className="field-notes">
            <div className="notebook-section-head">
              <h3>Field notes</h3>
              <span>unlocked as you play</span>
            </div>
            <div className="note-list">
              {FIELD_NOTES.map((n) => {
                const unlocked = n.unlocked(state);
                return (
                  <article key={n.id} className={`field-note ${unlocked ? '' : 'locked'}`}>
                    <h4>{unlocked ? n.title : '???'}</h4>
                    <p>
                      {unlocked
                        ? n.body
                        : 'A lesson is waiting here. Keep playing.'}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        </div>

        <footer className="panel-foot">
          <span>Ask how many. Ask what would change their mind. Write it down.</span>
          <span className="foot-hint desktop-only">Press N to close.</span>
          <span className="foot-hint touch-only">Tap ✕ to close.</span>
        </footer>
      </div>
    </div>
  );
}
