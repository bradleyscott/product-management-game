import { useEffect, useRef, useState } from 'react';
import { getWorkOptions } from '../engine/game';
import type { GameState } from '../engine/types';
import { StatusBar } from './StatusBar';
import { useDialogFocus } from './useDialogFocus';
import { useSurfaceKeys } from './useSurfaceKeys';
import { playSfx } from './audio';

interface Props {
  state: GameState;
  onChoose: (ids: string[]) => void;
  onBack: () => void;
}

export function WorkCommitment({ state, onChoose, onBack }: Props) {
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
  const capacityLabel =
    totalDays === 0
      ? '0 / 1 day'
      : hasMultiDay
        ? hasUncertain && selected.length === 1
          ? `${totalDays} days reserved · estimate pending`
          : `${totalDays}-day focus`
        : totalDays < 1
          ? `${totalDays} / 1 day · half day unused`
          : `${totalDays} / 1 day`;
  const capacityFill = hasMultiDay ? 1 : Math.min(1, totalDays);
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

  useSurfaceKeys((e) => {
    if (confirming) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setConfirming(false);
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (selectedIds.length > 0) {
        playSfx('select');
        setSelectedIds([]);
      } else {
        playSfx('select');
        onBack();
      }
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
  });

  const fullTask = selected.find((option) => option.days >= 1);
  const halfTasks = selected.filter((option) => option.days < 1);
  const morningTask = halfTasks[0];
  const afternoonTask = halfTasks[1];

  const renderPlanBlock = (
    option: (typeof options)[number],
    kind: 'full' | 'morning' | 'afternoon',
  ) => (
    <div className={`wb-plan-block is-${kind}`}>
      {kind === 'full' && (
        <span className="wb-plan-block-check" aria-hidden="true">
          ✓
        </span>
      )}
      <span className="wb-plan-block-top">
        <strong>{option.title}</strong>
        <em>{option.effort}</em>
      </span>
      <span className="wb-plan-block-meta">
        {kind === 'full'
          ? option.days > 1
            ? 'Today + tomorrow'
            : 'Full day'
          : kind === 'morning'
            ? 'Morning'
            : 'Afternoon'}
      </span>
    </div>
  );

  return (
    <div className="work-layer whiteboard-layer">
      <StatusBar state={state} />
      <div
        className="panel work-panel whiteboard wb-board"
        ref={panel}
        role="dialog"
        aria-label="Team focus"
      >
        <header className="wb-board-head">
          <div>
            <h2>What should the team build today?</h2>
            <p className="panel-sub">
              One full day, two halves, or a multi-day focus.
            </p>
          </div>
          <button
            className="secondary-button wb-back"
            onClick={() => {
              playSfx('select');
              onBack();
            }}
          >
            Back to office
          </button>
        </header>

        <div className="wb-plan-layout">
          <section className="wb-plan-board">
            <div className={`wb-plan-day ${fullTask ? 'is-full-day' : ''}`}>
              {fullTask ? (
                renderPlanBlock(fullTask, 'full')
              ) : (
                <div className="wb-plan-halves">
                  <div className="wb-plan-half is-morning">
                    <span className="wb-plan-half-label">Morning</span>
                    {morningTask
                      ? renderPlanBlock(morningTask, 'morning')
                      : null}
                  </div>
                  <div className="wb-plan-half is-afternoon">
                    <span className="wb-plan-half-label">Afternoon</span>
                    {afternoonTask
                      ? renderPlanBlock(afternoonTask, 'afternoon')
                      : null}
                  </div>
                </div>
              )}
            </div>

            {hasMultiDay && fullTask && (
              <div className="wb-plan-tomorrow">
                <span>Tomorrow</span>
                <strong>{fullTask.title}</strong>
              </div>
            )}

            <div className="wb-board-rail">
              <span>Day capacity</span>
              <div
                className="wb-board-track"
                role="progressbar"
                aria-label="Day capacity"
                aria-valuemin={0}
                aria-valuemax={1}
                aria-valuenow={Number(capacityFill.toFixed(2))}
              >
                <i style={{ width: `${capacityFill * 100}%` }} />
              </div>
              <strong>{capacityLabel}</strong>
            </div>
          </section>

          <aside className="wb-shelf">
            <div className="wb-shelf-head">
              <h3>Available work</h3>
            </div>
            <div className="wb-notes">
              {options.map((option, index) => {
                const isSelected = selectedIds.includes(option.id);
                const isDone = option.done;
                const isLocked = !option.available && !isDone;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`wb-note ${isSelected ? 'is-on-plan' : ''} ${
                      isLocked ? 'is-locked' : ''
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
                    <span className="wb-note-top">
                      <span className="wb-note-num">{index + 1}</span>
                      <span className="wb-note-effort">{option.effort}</span>
                      {isSelected && (
                        <span className="wb-note-check" aria-hidden="true">
                          ✓
                        </span>
                      )}
                      {isDone && <span className="wb-note-state">Done</span>}
                      {option.progress > 0 && !isDone && (
                        <span className="wb-note-state">
                          {option.progress}/{option.days} days
                        </span>
                      )}
                    </span>
                    <strong>{option.title}</strong>
                    <p>{option.summary}</p>
                    <span className="wb-note-meta">Risk · {option.risk}</span>
                    {option.unknown && (
                      <span
                        className={`wb-note-meta ${
                          option.unknown.open ? 'is-open' : 'is-known'
                        }`}
                      >
                        {option.unknown.open ? 'Open' : 'Answered'} ·{' '}
                        {option.unknown.open
                          ? option.unknown.question
                          : option.unknown.known}
                        {option.unknown.open && (
                          <em>{option.unknown.actorName} can answer.</em>
                        )}
                      </span>
                    )}
                    {!option.available && !isDone && option.lockedReason && (
                      <span className="wb-note-locked">
                        {option.lockedReason}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>

        {confirming && validFocus ? (
          <div
            className="confirm-row wb-confirm"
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
            <div className="wb-confirm-actions">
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
          <footer className="wb-board-foot">
            {selected.length > 0 && (
              <span className="work-selected">
                <span className="eyebrow">
                  {validFocus ? 'Selected focus' : 'Current selection'}
                </span>
                <strong>{selectionMessage}</strong>
              </span>
            )}
            <div className="work-actions">
              <button
                className="secondary-button wb-back-foot"
                onClick={() => {
                  playSfx('select');
                  onBack();
                }}
              >
                Back
              </button>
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
