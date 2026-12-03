import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  createGame,
  getWip,
  hasNewBeat,
  performAction,
} from './engine/game';
import type { Action, Column, GameState, Tone } from './engine/types';
import { OfficeScene } from './game/OfficeScene';
import { Dialogue } from './ui/Dialogue';
import { Hud } from './ui/Hud';
import { Board } from './ui/Board';
import { Notebook } from './ui/Notebook';
import { Ending } from './ui/Ending';
import { ToastStack, type ToastItem } from './ui/ToastStack';

function getInitialSeed(): number {
  const raw = new URLSearchParams(window.location.search).get('seed');
  if (raw) {
    const n = Number(raw);
    if (Number.isFinite(n)) return n >>> 0;
  }
  return (Math.random() * 0xffffffff) >>> 0;
}

function reducer(state: GameState, action: Action): GameState {
  if (action.type === 'reset') return createGame(action.seed);
  return performAction(state, action);
}

let toastId = 1;

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, () =>
    createGame(getInitialSeed()),
  );
  const [boardOpen, setBoardOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const sceneHost = useRef<HTMLDivElement>(null);
  const officeRef = useRef<OfficeScene | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const seenLog = useRef(state.log.length);
  const lastSeed = useRef(state.seed);

  const paused =
    !!state.pending || state.ended || boardOpen || notebookOpen;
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
      get office() {
        return officeRef.current;
      },
    };
  }, []);

  useEffect(() => {
    officeRef.current?.setState(state);
  }, [state]);

  useEffect(() => {
    officeRef.current?.setPaused(paused);
  }, [paused]);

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
        if (s.pending || s.ended) return;
        setBoardOpen((v) => !v);
        setNotebookOpen(false);
      } else if (e.key === 'n' || e.key === 'N') {
        if (s.pending || s.ended) return;
        setNotebookOpen((v) => !v);
        setBoardOpen(false);
      } else if (e.key === 'Escape') {
        setBoardOpen(false);
        setNotebookOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const choose = useCallback((index: number) => {
    dispatch({ type: 'option', index });
  }, []);

  const restart = useCallback(() => {
    const seed = (Math.random() * 0xffffffff) >>> 0;
    dispatch({ type: 'reset', seed });
    setToasts([]);
    setBoardOpen(false);
    setNotebookOpen(false);
    setPrompt(null);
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

      {state.pending && (
        <Dialogue pending={state.pending} onChoose={choose} />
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
