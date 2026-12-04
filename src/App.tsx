import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  createGame,
  getNextHint,
  getWip,
  hasNewBeat,
  performAction,
} from './engine/game';
import { FACT_INFO } from './engine/content';
import { loadGame, saveGame } from './engine/save';
import type {
  Action,
  Column,
  GameState,
  Meter,
  Pending,
  Tone,
} from './engine/types';
import { OfficeScene } from './game/OfficeScene';
import { Dialogue } from './ui/Dialogue';
import { Hud } from './ui/Hud';
import { Board } from './ui/Board';
import { Notebook } from './ui/Notebook';
import { Ending } from './ui/Ending';
import { Debrief, type DebriefData, type DebriefDelta } from './ui/Debrief';
import { ToastStack, type ToastItem } from './ui/ToastStack';

function getUrlSeed(): number | null {
  const raw = new URLSearchParams(window.location.search).get('seed');
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n >>> 0 : null;
}

function randomSeed(): number {
  return (Math.random() * 0xffffffff) >>> 0;
}

function initGame(): GameState {
  const urlSeed = getUrlSeed();
  const saved = loadGame();
  if (saved && (urlSeed === null || saved.seed === urlSeed)) return saved;
  return createGame(urlSeed ?? randomSeed());
}

const METER_LABELS: Record<Meter, string> = {
  team: 'TEAM',
  customer: 'CUSTOMER',
  exec: 'EXEC',
  energy: 'ENERGY',
};

function buildDebrief(
  start: GameState,
  end: GameState,
  cancelled: boolean,
): DebriefData | null {
  if (end.ended) return null;
  const pending = start.pending;
  if (
    !pending ||
    pending.slack ||
    pending.id === 'intro' ||
    pending.id.startsWith('nothing-') ||
    pending.id.startsWith('greet-')
  ) {
    return null;
  }

  const deltas: DebriefDelta[] = [];
  const addDelta = (label: string, diff: number, invert = false) => {
    if (diff === 0) return;
    const good = invert ? diff < 0 : diff > 0;
    deltas.push({
      label,
      value: `${diff > 0 ? '+' : '−'}${Math.abs(diff)}`,
      tone: good ? 'good' : 'bad',
    });
  };

  for (const key of ['team', 'customer', 'exec', 'energy'] as const) {
    addDelta(METER_LABELS[key], end.meters[key] - start.meters[key]);
  }
  addDelta('RISK', end.risk - start.risk, true);
  addDelta('DEBT', end.designDebt - start.designDebt, true);

  const cards = end.cards
    .filter((c) => !start.cards.some((old) => old.id === c.id))
    .map((c) => c.title);
  const removedCards = start.cards
    .filter((c) => !end.cards.some((next) => next.id === c.id))
    .map((c) => c.title);
  const facts = Object.keys(end.facts)
    .filter((id) => !start.facts[id] && FACT_INFO[id])
    .map((id) => FACT_INFO[id].title);

  return {
    speaker: pending.speaker,
    cancelled,
    dayEnded: end.day !== start.day,
    deltas,
    cards,
    removedCards,
    facts,
    next: getNextHint(end),
  };
}

function reducer(state: GameState, action: Action): GameState {
  if (action.type === 'reset') return createGame(action.seed);
  return performAction(state, action);
}

let toastId = 1;

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initGame);
  const [boardOpen, setBoardOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [debrief, setDebrief] = useState<DebriefData | null>(null);

  const sceneHost = useRef<HTMLDivElement>(null);
  const officeRef = useRef<OfficeScene | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const seenLog = useRef(state.log.length);
  const lastSeed = useRef(state.seed);
  const conversationStart = useRef<GameState | null>(null);
  const prevPending = useRef<Pending | null>(null);
  const cancelledRef = useRef(false);
  const suppressNextLogs = useRef(false);

  const paused =
    !!state.pending ||
    state.ended ||
    boardOpen ||
    notebookOpen ||
    !!debrief;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const pushToast = useCallback((text: string, tone: Tone = 'info') => {
    setToasts((t) =>
      [...t, { id: toastId++, text, tone }].slice(-4),
    );
  }, []);

  const openBoard = useCallback(() => {
    if (stateRef.current.pending || stateRef.current.ended) return;
    setBoardOpen(true);
    setNotebookOpen(false);
  }, []);

  const openNotebook = useCallback(() => {
    if (stateRef.current.pending || stateRef.current.ended) return;
    setNotebookOpen(true);
    setBoardOpen(false);
  }, []);

  useEffect(() => {
    if (!sceneHost.current) return;
    const office = new OfficeScene(sceneHost.current, {
      onTalk: (actor) => dispatch({ type: 'talk', actor }),
      onBoard: () => {
        if (!pausedRef.current) openBoard();
      },
      onNotebook: () => {
        if (!pausedRef.current) openNotebook();
      },
      onCoffee: () => {
        if (pausedRef.current) return;
        const s = stateRef.current;
        if (s.coffeeUsedDay === s.day) {
          pushToast('You have already had your coffee today.', 'info');
          return;
        }
        dispatch({ type: 'coffee' });
      },
      onPrompt: setPrompt,
    });
    officeRef.current = office;
    return () => {
      office.dispose();
      officeRef.current = null;
    };
  }, [openBoard, openNotebook, pushToast]);

  // A tiny dev hook: useful for driving the UI from Playwright, and for
  // poking at balance without replaying the whole week.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __shipit?: unknown }).__shipit = {
      get state() {
        return stateRef.current;
      },
      dispatch,
      hasNewBeat,
      getWip,
      getNextHint,
      get office() {
        return officeRef.current;
      },
    };
  }, []);

  useEffect(() => {
    // Focus first: setState paints the mood bubbles and the board label from
    // the current focus.
    const hint = getNextHint(state);
    officeRef.current?.setFocusActor(hint.actor);
    officeRef.current?.setBoardFocus(hint.target === 'board');
    officeRef.current?.setState(state);
  }, [state]);

  useEffect(() => {
    officeRef.current?.setPaused(paused);
  }, [paused]);

  // Autosave on every state change, and again when the page is hidden. Mobile
  // browsers will discard a background tab without warning; this is the bit
  // that lets the player come back to the same Monday.
  useEffect(() => {
    saveGame(state);
  }, [state]);

  useEffect(() => {
    const save = () => saveGame(stateRef.current);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Build a small debrief when a conversation closes. This is intentionally
  // computed from snapshots, so it includes follow-up beats and end-of-day
  // consequences, not just the last click.
  useEffect(() => {
    const prev = prevPending.current;
    const curr = state.pending;

    if (!prev && curr) {
      conversationStart.current = state;
      prevPending.current = curr;
      return;
    }

    if (prev && curr) {
      if (curr.id !== prev.id) {
        if (curr.id === 'dana-d2' || curr.id === 'dana-d3') {
          const start = conversationStart.current;
          if (start) {
            const data = buildDebrief(start, state, false);
            if (data) {
              suppressNextLogs.current = true;
              setDebrief(data);
              setToasts([]);
            }
          }
          conversationStart.current = state;
        } else if (curr.id === 'demo') {
          conversationStart.current = null;
        } else if (prev.id.startsWith('greet-')) {
          // The greeting was free; the debrief should start when the real
          // conversation does.
          conversationStart.current = state;
        }
      }
      prevPending.current = curr;
      return;
    }

    if (prev && !curr) {
      const start = conversationStart.current;
      if (start) {
        const data = buildDebrief(start, state, cancelledRef.current);
        if (data) {
          suppressNextLogs.current = true;
          setDebrief(data);
          setToasts([]);
        }
      }
      conversationStart.current = null;
      cancelledRef.current = false;
      prevPending.current = null;
    }
  }, [state]);

  useEffect(() => {
    if (state.pending) {
      setBoardOpen(false);
      setNotebookOpen(false);
    }
  }, [state.pending]);

  // Turn new log entries into transient toasts.
  useEffect(() => {
    if (state.seed !== lastSeed.current) {
      lastSeed.current = state.seed;
      seenLog.current = 0;
    }
    const fresh = state.log.slice(seenLog.current);
    seenLog.current = state.log.length;
    if (suppressNextLogs.current) {
      suppressNextLogs.current = false;
      return;
    }
    if (fresh.length === 0) return;
    setToasts((t) =>
      [
        ...t,
        ...fresh.map((l) => ({
          id: toastId++,
          text: l.text,
          tone: l.tone,
        })),
      ].slice(-4),
    );
  }, [state.log, state.seed]);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => {
      setToasts((t) => t.slice(1));
    }, 3800);
    return () => clearTimeout(timer);
  }, [toasts]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.get('seed')) {
      url.searchParams.set('seed', String(state.seed));
      window.history.replaceState(null, '', url);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const s = stateRef.current;
      if (e.key === 'b' || e.key === 'B') {
        if (s.pending || s.ended || debrief) return;
        setBoardOpen((v) => !v);
        setNotebookOpen(false);
      } else if (e.key === 'n' || e.key === 'N') {
        if (s.pending || s.ended || debrief) return;
        setNotebookOpen((v) => !v);
        setBoardOpen(false);
      } else if (e.key === 'Escape') {
        if (debrief) {
          setDebrief(null);
          return;
        }
        setBoardOpen(false);
        setNotebookOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [debrief]);

  const choose = useCallback((index: number) => {
    dispatch({ type: 'option', index });
  }, []);

  const leaveConversation = useCallback(() => {
    cancelledRef.current = true;
    dispatch({ type: 'cancel' });
  }, []);

  const restart = useCallback(() => {
    const seed = randomSeed();
    dispatch({ type: 'reset', seed });
    setToasts([]);
    setBoardOpen(false);
    setNotebookOpen(false);
    setPrompt(null);
    setDebrief(null);
    conversationStart.current = null;
    prevPending.current = null;
    const url = new URL(window.location.href);
    url.searchParams.set('seed', String(seed));
    window.history.replaceState(null, '', url);
  }, []);

  return (
    <div className={`game-root ${paused ? 'is-paused' : ''}`}>
      <div ref={sceneHost} className="scene-host" />

      <Hud state={state} onBoard={openBoard} onNotebook={openNotebook} />

      {prompt && !paused && <div className="interact-prompt">{prompt}</div>}

      <ToastStack toasts={toasts} />

      {!debrief && state.pending && (
        <Dialogue
          pending={state.pending}
          onChoose={choose}
          onLeave={
            state.pending.cancellable ? leaveConversation : undefined
          }
        />
      )}

      {debrief && (
        <Debrief data={debrief} onClose={() => setDebrief(null)} />
      )}

      {boardOpen && (
        <Board
          state={state}
          onClose={() => setBoardOpen(false)}
          onWork={(cardId) => dispatch({ type: 'work', cardId })}
          onMove={(cardId, column: Column) =>
            dispatch({ type: 'moveCard', cardId, column })
          }
        />
      )}

      {notebookOpen && (
        <Notebook state={state} onClose={() => setNotebookOpen(false)} />
      )}

      {state.ended && state.outcome && (
        <Ending state={state} onRestart={restart} />
      )}
    </div>
  );
}
