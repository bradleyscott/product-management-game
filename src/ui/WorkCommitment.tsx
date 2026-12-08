import { useEffect, useRef, useState } from 'react';
import { getWorkOptions } from '../engine/game';
import type { GameState } from '../engine/types';
import { StatusBar } from './StatusBar';
import { useDialogFocus } from './useDialogFocus';
import { playSfx } from './audio';

interface Props {
  state: GameState;
  showShortcuts: boolean;
  onChoose: (ids: string[]) => void;
}

export function WorkCommitment({ state, showShortcuts, onChoose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const options = getWorkOptions(state);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  useDialogFocus(panel, true);

  const selected = options.filter((o) => selectedIds.includes(o.id));
  const totalDays = selected.reduce((sum, o) => sum + o.days, 0);
  const hasMultiDay = selected.some((o) => o.days > 1);
  const hasUncertain = selected.some((o) => o.uncertain);
  const validFocus =
    selected.length > 0 &&
    (hasMultiDay ? selected.length === 1 : totalDays <= 1);
  const capacityLabel = hasMultiDay
    ? hasUncertain && selected.length === 1
      ? `${totalDays} days reserved · estimate pending`
      : `${totalDays}-day focus`
    : totalDays < 1
      ? `${totalDays} / 1 day · half day unused`
      : `${totalDays} / 1 day`;
  const selectionMessage = !selected.length
    ? 'Choose a focus that fills one full day.'
    : validFocus
      ? selected.map((o) => o.title).join(' + ')
      : hasUncertain
        ? 'An unconfirmed estimate must be the only selection.'
        : hasMultiDay
          ? 'A multi-day focus must be the only selection.'
          : 'Overcommitted — remove a task.';
  const openUnknowns = selected
    .flatMap((option) =>
      option.unknown?.open ? [{ ...option.unknown, title: option.title }] : [],
    )
    .filter(
      (unknown, index, all) =>
        all.findIndex((other) => other.question === unknown.question) === index,
    );

  const toggle = (id: string) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    const nextSelected = options.filter((o) => next.includes(o.id));
    const nextTotal = nextSelected.reduce((sum, o) => sum + o.days, 0);
    const nextMulti = nextSelected.some((o) => o.days > 1);
    const nextValid =
      nextSelected.length > 0 &&
      (nextMulti ? nextSelected.length === 1 : nextTotal <= 1);
    if (next.length > selectedIds.length && !nextValid) playSfx('blocked');
    else playSfx('select');
    setSelectedIds(next);
  };

  useEffect(() => {
    if (!confirming) return;
    // Focus Cancel, not Commit. A second Enter should never commit the team.
    const button = panel.current?.querySelector<HTMLButtonElement>(
      '.confirm-row .secondary-button',
    );
    button?.focus();
  }, [confirming]);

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
      if (confirming) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setConfirming(false);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedIds([]);
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const cards = Array.from(
          panel.current?.querySelectorAll<HTMLButtonElement>(
            '[data-work]:not(:disabled)',
          ) ?? [],
        );
        if (cards.length > 0) {
          e.preventDefault();
          const index = cards.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const next =
            e.key === 'ArrowDown'
              ? Math.min(cards.length - 1, Math.max(0, index + 1))
              : Math.max(0, index - 1);
          cards[next]?.focus();
        }
        return;
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= options.length) {
        const option = options[n - 1];
        if (option.available && !option.done) {
          e.preventDefault();
          toggle(option.id);
        } else {
          playSfx('blocked');
        }
      }
      if ((e.key === 'c' || e.key === 'C') && validFocus) {
        e.preventDefault();
        playSfx('select');
        setConfirming(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirming, options, validFocus]);

  return (
    <div className="work-layer">
      <StatusBar state={state} />
      <div
        className="panel work-panel"
        ref={panel}
        role="dialog"
        aria-label="Team focus"
      >
        <header className="work-head">
          <div>
            <h2>What should the team build today?</h2>
            <p className="panel-sub">
              Fill the day: one full-day task, two half-day tasks, or one
              multi-day focus. Open questions name who can answer them;
              unanswered ones mark that person on tomorrow’s calendar.
            </p>
          </div>
        </header>

        <div className="work-grid">
          {options.map((option, index) => {
            const isSelected = selectedIds.includes(option.id);
            const isDone = option.done;
            const isLocked = !option.available && !isDone;
            return (
              <button
                key={option.id}
                type="button"
                className={`work-card ${isSelected ? 'is-selected' : ''} ${
                  !option.available && !isDone ? 'is-locked' : ''
                } ${isDone ? 'is-done' : ''}`}
                data-work={option.id}
                data-autofocus={index === 0 ? true : undefined}
                aria-pressed={isSelected}
                aria-disabled={isLocked}
                disabled={isDone}
                onClick={() => {
                  if (isLocked) {
                    playSfx('blocked');
                    return;
                  }
                  if (!isDone) toggle(option.id);
                }}
              >
                {showShortcuts && (
                  <span className="choice-number">{index + 1}</span>
                )}
                {(isDone || option.progress > 0) && (
                  <div className="work-card-top">
                    {isDone && <span className="work-done">DONE</span>}
                    {option.progress > 0 && !isDone && (
                      <span className="work-progress">
                        {option.progress}/{option.days} days
                      </span>
                    )}
                  </div>
                )}
                <h3>{option.title}</h3>
                <p className="work-summary">{option.summary}</p>
                <dl className="work-meta">
                  <div>
                    <dt>Effort</dt>
                    <dd>{option.effort}</dd>
                  </div>
                  <div>
                    <dt>Risk</dt>
                    <dd>{option.risk}</dd>
                  </div>
                  {option.unknown && (
                    <div
                      className={`work-meta-unknown ${
                        option.unknown.open ? 'is-open' : 'is-known'
                      }`}
                    >
                      <dt>
                        {option.unknown.open ? 'Open question' : 'Answered'}
                      </dt>
                      <dd>
                        {option.unknown.open
                          ? option.unknown.question
                          : option.unknown.known}
                        {option.unknown.open && (
                          <span className="work-unknown-owner">
                            {option.unknown.actorName} can answer.
                          </span>
                        )}
                      </dd>
                    </div>
                  )}
                </dl>
                {!option.available && !isDone && option.lockedReason && (
                  <p className="work-locked">{option.lockedReason}</p>
                )}
              </button>
            );
          })}
        </div>

        {confirming && validFocus ? (
          <div
            className="confirm-row"
            role="alertdialog"
            aria-label="Confirm team focus"
          >
            <p>
              Commit the team to{' '}
              <strong>{selected.map((o) => o.title).join(' + ')}</strong>?{' '}
              {hasMultiDay
                ? hasUncertain
                  ? `This estimate is not confirmed; the team will reserve ${totalDays} days, so it will not finish today.`
                  : 'This focus is longer than a day; it will not finish today.'
                : 'This is today’s focus; you cannot switch later today.'}
            </p>
            {openUnknowns.length > 0 && (
              <section className="confirm-unknowns">
                <strong>Still open</strong>
                {openUnknowns.map((unknown) => (
                  <p key={unknown.question}>
                    {unknown.question}{' '}
                    <em>{unknown.actorName} can answer this.</em>
                    {unknown.consequence ? ` ${unknown.consequence}` : ''}
                  </p>
                ))}
                <p className="confirm-carry">
                  Unanswered questions mark that person on tomorrow’s calendar.
                </p>
              </section>
            )}
            <div>
              <button
                className="secondary-button"
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
              <button
                className="primary-button"
                data-confirm
                onClick={() => {
                  playSfx('confirm');
                  setConfirming(false);
                  onChoose(selectedIds);
                }}
              >
                Commit the team
              </button>
            </div>
          </div>
        ) : (
          <footer className="work-foot">
            <span className="work-selected">
              <span className="eyebrow">
                {validFocus ? 'SELECTED FOCUS' : 'CURRENT SELECTION'}
              </span>
              <strong>{selectionMessage}</strong>
            </span>
            <div className="work-actions">
              <span className={`work-capacity ${validFocus ? 'is-valid' : ''}`}>
                {capacityLabel}
              </span>
              {showShortcuts && (
                <span className="work-hint">
                  1–5 toggle · C commit · Esc clear
                </span>
              )}
              <button
                className="primary-button"
                disabled={!validFocus}
                onClick={() => {
                  playSfx('select');
                  setConfirming(true);
                }}
              >
                Commit the team
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
