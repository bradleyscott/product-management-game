import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  createGame,
  getBeatForActor,
  getCompletedBooked,
  getDayRequests,
  getNextBooked,
  getPendingBooked,
  getWorkOptions,
  hasNewBeat,
  isDanaIntro,
  performAction,
} from './engine/game';
import { loadGame } from './engine/save';
import type { Action, ActorId, GameState } from './engine/types';
import type { InteractPrompt, OfficeScene } from './game/OfficeScene';
import { actionResetsUserZoom } from './game/zoom';
import { conversationsDoneMessage, resolveApproach } from './game/approach';
import {
  getStageCaption,
  isStagePhase,
  type InterludeTarget,
  type StageTransition,
} from './game/stage';
import { Briefing } from './ui/Briefing';
import { CharacterSelect } from './ui/CharacterSelect';
import { CompanyBrief } from './ui/CompanyBrief';
import { Response } from './ui/Response';
import { DayCalendar } from './ui/DayCalendar';
import { DayPlan } from './ui/DayPlan';
import { DeskMenu } from './ui/DeskMenu';
import { Notebook } from './ui/Notebook';
import { Dialogue } from './ui/Dialogue';
import { Debrief } from './ui/Debrief';
import { WorkCommitment } from './ui/WorkCommitment';
import { Recap } from './ui/Recap';
import { Demo } from './ui/Demo';
import { DemoArrival } from './ui/DemoArrival';
import { Ending } from './ui/Ending';
import { Interlude } from './ui/Interlude';
import { PhaseTransition } from './ui/PhaseTransition';
import { Help } from './ui/Help';
import { SoundProvider, SoundToggle } from './ui/Sound';
import { ToastStack, type ToastItem } from './ui/ToastStack';
import { PwaUpdate } from './ui/PwaUpdate';
import { useSurfaceKeys } from './ui/useSurfaceKeys';
import { useGamePersistence } from './ui/useGamePersistence';
import { useKeyboardMode } from './ui/useKeyboardMode';
import { useLatestRef } from './ui/useLatestRef';
import { useMediaQuery } from './ui/useMediaQuery';
import { useOfficeScene } from './ui/useOfficeScene';
import { useSoundscape } from './ui/useSoundscape';
import { playSfx } from './ui/audio';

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

function reducer(state: GameState, action: Action): GameState {
  return performAction(state, action);
}

type InterludeState = {
  target: InterludeTarget;
  label: string;
};

const DANA_WAITING = 'Dana is waiting for you at the meeting nook.';

export default function App() {
  const [state, rawDispatch] = useReducer(reducer, undefined, initGame);
  const [interlude, setInterlude] = useState<InterludeState | null>(null);
  const [transition, setTransition] = useState<StageTransition | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [deskMenuOpen, setDeskMenuOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [prompt, setPrompt] = useState<InteractPrompt | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextToastId = useRef(1);
  const keyboardMode = useKeyboardMode();
  const desktopStage = useMediaQuery('(min-width: 1180px) and (pointer: fine)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { soundEnabled, toggleSound } = useSoundscape(state.phase);
  useGamePersistence(state);

  const sceneHost = useRef<HTMLDivElement>(null);
  const officeRef = useRef<OfficeScene | null>(null);
  const [planHeight, setPlanHeight] = useState(0);
  const handlePlanHeight = useCallback((height: number) => {
    const next = Math.max(0, Math.round(height));
    officeRef.current?.setSafeBottom(next);
    setPlanHeight((current) => (current === next ? current : next));
  }, []);
  const dispatch = useCallback((action: Action) => {
    if (actionResetsUserZoom(action)) officeRef.current?.resetUserZoom();
    rawDispatch(action);
  }, []);
  const stateRef = useLatestRef(state);
  const prevPhase = useRef(state.phase);
  const timers = useRef<number[]>([]);
  const afterInterlude = useRef<(() => void) | null>(null);
  const showShortcuts = keyboardMode;

  const clearTimers = () => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  };

  const showToast = useCallback(
    (text: string, tone: ToastItem['tone'] = 'info') => {
      const id = nextToastId.current;
      nextToastId.current += 1;
      setToasts((current) => [...current.slice(-2), { id, text, tone }]);
      const timer = window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 3600);
      timers.current.push(timer);
    },
    [],
  );

  const scenePaused =
    (state.phase !== 'hub' && !interlude) ||
    calendarOpen ||
    deskMenuOpen ||
    notebookOpen;

  useEffect(() => {
    if (state.phase !== 'hub') {
      setCalendarOpen(false);
      setDeskMenuOpen(false);
      setNotebookOpen(false);
    }
  }, [state.phase]);

  // A sunset beat when the team focus resolves. The recap waits behind it.
  useEffect(() => {
    if (state.phase === 'recap' && prevPhase.current === 'work') {
      playSfx('sunset');
      if (!reducedMotion) {
        setTransition('sunset');
        const t = window.setTimeout(() => setTransition(null), 2100);
        timers.current.push(t);
      }
    }
    prevPhase.current = state.phase;
  }, [reducedMotion, state.phase]);

  useEffect(() => {
    if (helpOpen) return;
    const timer = window.setTimeout(() => {
      const active = document.querySelector<HTMLElement>('[data-autofocus]');
      active?.focus();
    }, 0);
    timers.current.push(timer);
  }, [helpOpen]);

  useSurfaceKeys((e) => {
    if (e.key === '?') {
      e.preventDefault();
      setHelpOpen((v) => !v);
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      toggleSound();
    } else if (e.key === 'Escape' && helpOpen) {
      e.preventDefault();
      setHelpOpen(false);
    } else if (e.key === 'Escape' && transition) {
      e.preventDefault();
      setTransition(null);
    }
  });

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const beginInterlude = useCallback(
    (target: InterludeState['target'], label: string, after: () => void) => {
      if (reducedMotion) {
        after();
        return;
      }
      afterInterlude.current = after;
      setInterlude({ target, label });
      officeRef.current?.playInterlude(target, () => {
        const run = afterInterlude.current;
        afterInterlude.current = null;
        setInterlude(null);
        run?.();
      });
      // If the path is blocked or the scene cannot reach the target, snap to
      // it rather than trapping the player in the transition.
      const fallback = window.setTimeout(() => {
        officeRef.current?.finishInterlude();
      }, 3200);
      timers.current.push(fallback);
    },
    [reducedMotion],
  );

  const enterDemoSequence = useCallback(
    (after: () => void) => {
      // The room fills while the player walks in: Dana, Marcus and the Cedar &
      // Salt guests head for the meeting table before the arrival card lands.
      officeRef.current?.gatherForDemo();
      beginInterlude('meeting', 'Heading into the room…', after);
    },
    [beginInterlude],
  );

  const runApproach = useCallback(
    (actor: ActorId, walk: boolean) => {
      const result = resolveApproach(stateRef.current, actor);
      if (!result) return;
      if (result.kind === 'message') {
        showToast(result.text, 'story');
        return;
      }
      if (!walk) {
        dispatch({ type: 'talk', actor });
        return;
      }
      if (result.kind === 'brief') {
        beginInterlude('meeting', 'Heading to Dana…', () =>
          dispatch({ type: 'talk', actor: 'dana' }),
        );
        return;
      }
      beginInterlude(
        result.actor,
        `Walking over to ${result.actor[0].toUpperCase()}${result.actor.slice(1)}…`,
        () => dispatch({ type: 'talk', actor: result.actor }),
      );
    },
    [beginInterlude, dispatch, showToast],
  );

  const talkNow = useCallback(
    (actor: ActorId) => runApproach(actor, false),
    [runApproach],
  );

  const talk = useCallback(
    (actor: ActorId) => runApproach(actor, true),
    [runApproach],
  );

  const goToDana = useCallback(() => runApproach('dana', true), [runApproach]);

  const openCalendar = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'hub') return;
    if (!s.danaBriefed) {
      showToast(DANA_WAITING, 'story');
      return;
    }
    if (s.slotsLeft <= 0) {
      showToast(conversationsDoneMessage(s), 'story');
      return;
    }
    setDeskMenuOpen(false);
    setNotebookOpen(false);
    beginInterlude('desk', 'Heading to your desk…', () =>
      setCalendarOpen(true),
    );
  }, [beginInterlude, showToast]);

  const handleDesk = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'hub') return;
    if (!s.danaBriefed) {
      showToast(DANA_WAITING, 'story');
      return;
    }
    setCalendarOpen(false);
    setNotebookOpen(false);
    setDeskMenuOpen(true);
  }, [showToast]);

  const openCalendarFromDesk = useCallback(() => {
    const s = stateRef.current;
    setDeskMenuOpen(false);
    if (s.slotsLeft <= 0) {
      showToast(conversationsDoneMessage(s), 'story');
      return;
    }
    setCalendarOpen(true);
  }, [showToast]);

  const openNotebook = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'hub' || !s.danaBriefed) return;
    setDeskMenuOpen(false);
    setCalendarOpen(false);
    setNotebookOpen(true);
  }, []);

  const closeNotebook = useCallback(() => {
    setNotebookOpen(false);
  }, []);

  const handleBoard = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'hub') return;
    if (!s.danaBriefed) {
      showToast(DANA_WAITING, 'story');
      return;
    }
    if (s.slotsLeft > 0) {
      showToast('The board opens after your scheduled conversations.', 'story');
      return;
    }
    if (s.day === 3) {
      enterDemoSequence(() => dispatch({ type: 'startDemo' }));
      return;
    }
    dispatch({ type: 'goToWork' });
  }, [enterDemoSequence, showToast]);

  const handleCoffee = useCallback(() => {
    playSfx('coffee');
    showToast('You make a coffee. For a second, the office is quiet.', 'story');
  }, [showToast]);

  useOfficeScene({
    hostRef: sceneHost,
    officeRef,
    state,
    paused: scenePaused,
    desktopStage,
    transition,
    handlers: {
      onTalk: talkNow,
      onBoard: handleBoard,
      onDesk: handleDesk,
      onCoffee: handleCoffee,
      onPrompt: setPrompt,
    },
  });

  const goToWork = useCallback(() => {
    beginInterlude('board', 'Heading to the board…', () =>
      dispatch({ type: 'goToWork' }),
    );
  }, [beginInterlude]);

  const goToDemo = useCallback(() => {
    enterDemoSequence(() => dispatch({ type: 'startDemo' }));
  }, [enterDemoSequence]);

  const leaveWork = useCallback(() => {
    dispatch({ type: 'leaveWork' });
  }, [dispatch]);

  const bookConversations = useCallback(
    (actors: ActorId[]) => {
      dispatch({ type: 'scheduleConversations', actors });
      setCalendarOpen(false);
      showToast(
        'Calendar booked. The first conversation is marked on the floor.',
        'good',
      );
    },
    [showToast],
  );

  const continueDebrief = useCallback(() => {
    const s = stateRef.current;
    if (s.slotsLeft > 0 || s.day !== 3) {
      // Back to the office. The next booked person, or the board, is already
      // highlighted there.
      dispatch({ type: 'continueAfterDebrief' });
      return;
    }
    enterDemoSequence(() => dispatch({ type: 'continueAfterDebrief' }));
  }, [enterDemoSequence]);

  const continueRecap = useCallback(() => {
    playSfx('sunrise');
    if (reducedMotion) {
      dispatch({ type: 'nextDay' });
      return;
    }
    clearTimers();
    setTransition('night');
    const night = window.setTimeout(() => {
      dispatch({ type: 'nextDay' });
      setTransition('sunrise');
      const sunrise = window.setTimeout(() => setTransition(null), 1800);
      timers.current.push(sunrise);
    }, 900);
    timers.current.push(night);
  }, [reducedMotion]);

  const restart = useCallback(() => {
    playSfx('confirm');
    clearTimers();
    const seed = randomSeed();
    officeRef.current?.resetRun();
    setCalendarOpen(false);
    setDeskMenuOpen(false);
    setNotebookOpen(false);
    dispatch({ type: 'restart', seed });
    const url = new URL(window.location.href);
    url.searchParams.set('seed', String(seed));
    window.history.replaceState(null, '', url);
  }, []);

  // Dev hook for smoke tests and balance exploration.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __tableStakes?: unknown }).__tableStakes = {
      get state() {
        return stateRef.current;
      },
      dispatch,
      hasNewBeat,
      getBeatForActor,
      getCompletedBooked,
      getDayRequests,
      getNextBooked,
      getPendingBooked,
      getWorkOptions,
      isDanaIntro,
      scene: () => officeRef.current?.debug(),
    };
  }, []);

  const showOverlay = !interlude && !transition;
  const stageActive = desktopStage && isStagePhase(state.phase);
  const stageCaption = stageActive ? getStageCaption(state) : null;
  const takingOver = calendarOpen || state.phase === 'work';

  return (
    <SoundProvider enabled={soundEnabled} onToggle={toggleSound}>
      <div
        className={`game-root phase-${state.phase} ${
          stageActive ? 'is-stage' : ''
        } ${state.phase === 'hub' && !calendarOpen ? 'has-compact-plan' : ''} ${
          takingOver ? 'is-takeover' : ''
        }`}
        style={{ '--plan-height': `${planHeight}px` } as CSSProperties}
      >
        <div ref={sceneHost} className="scene-host">
          <div className="scene-grade" aria-hidden="true">
            <div className="scene-grade__tilt" />
          </div>
        </div>

        {stageCaption && (
          <div className="stage-caption" aria-hidden="true">
            <span className="stage-live-dot" />
            {stageCaption}
          </div>
        )}

        {showOverlay && state.phase === 'character' && (
          <CharacterSelect
            onConfirm={(name, avatar) =>
              dispatch({ type: 'chooseCharacter', name, avatar })
            }
          />
        )}

        {showOverlay && state.phase === 'company' && (
          <CompanyBrief
            playerName={state.playerName}
            onContinue={() => dispatch({ type: 'continueCompany' })}
          />
        )}

        {showOverlay && state.phase === 'brief' && (
          <Briefing
            state={state}
            showShortcuts={showShortcuts}
            reducedMotion={reducedMotion}
            onStart={() => dispatch({ type: 'start' })}
          />
        )}

        {showOverlay && state.phase === 'hub' && calendarOpen && (
          <DayCalendar
            state={state}
            showShortcuts={showShortcuts}
            onBook={bookConversations}
            onClose={() => setCalendarOpen(false)}
          />
        )}

        {showOverlay && state.phase === 'hub' && !calendarOpen && (
          <DayPlan
            state={state}
            showShortcuts={showShortcuts}
            onGoToDana={goToDana}
            onOpenCalendar={openCalendar}
            onTalk={talk}
            onGoToWork={goToWork}
            onGoToDemo={goToDemo}
            onHeightChange={handlePlanHeight}
          />
        )}

        {showOverlay &&
          state.phase === 'hub' &&
          !calendarOpen &&
          deskMenuOpen &&
          !notebookOpen && (
            <DeskMenu
              state={state}
              showShortcuts={showShortcuts}
              onCalendar={openCalendarFromDesk}
              onNotebook={openNotebook}
              onClose={() => setDeskMenuOpen(false)}
            />
          )}

        {showOverlay &&
          state.phase === 'hub' &&
          !calendarOpen &&
          notebookOpen && <Notebook state={state} onClose={closeNotebook} />}

        {showOverlay && state.phase === 'dialogue' && state.pending && (
          <Dialogue
            pending={state.pending}
            showShortcuts={showShortcuts}
            reducedMotion={reducedMotion}
            onChoose={(index) => dispatch({ type: 'option', index })}
            onLeave={() => dispatch({ type: 'leave' })}
          />
        )}

        {showOverlay && state.phase === 'response' && state.response && (
          <Response
            data={state.response}
            reducedMotion={reducedMotion}
            onContinue={() => dispatch({ type: 'finishResponse' })}
          />
        )}

        {showOverlay && state.phase === 'debrief' && state.debrief && (
          <Debrief data={state.debrief} onContinue={continueDebrief} />
        )}

        {showOverlay && state.phase === 'work' && (
          <WorkCommitment
            state={state}
            onChoose={(ids) => dispatch({ type: 'chooseFocus', ids })}
            onBack={leaveWork}
          />
        )}

        {showOverlay && state.phase === 'recap' && state.recap && (
          <Recap recap={state.recap} onContinue={continueRecap} />
        )}

        {showOverlay && state.phase === 'arrival' && (
          <DemoArrival
            showShortcuts={showShortcuts}
            onEnter={() => dispatch({ type: 'enterDemo' })}
          />
        )}

        {showOverlay && state.phase === 'demo' && (
          <Demo
            state={state}
            showShortcuts={showShortcuts}
            onChoose={(id) => dispatch({ type: 'chooseFraming', id })}
          />
        )}

        {showOverlay && state.phase === 'ended' && state.outcome && (
          <Ending state={state} onRestart={restart} />
        )}

        {showOverlay && state.phase === 'hub' && !calendarOpen && prompt && (
          <div className="interact-prompt">
            {prompt.key && <kbd className="interact-keycap">{prompt.key}</kbd>}
            <span>{prompt.label}</span>
          </div>
        )}

        <ToastStack toasts={toasts} />

        <PwaUpdate />

        {interlude && <Interlude label={interlude.label} />}

        {transition && (
          <div className="transition-click" onClick={() => setTransition(null)}>
            <PhaseTransition kind={transition} />
          </div>
        )}

        {helpOpen && <Help onClose={() => setHelpOpen(false)} />}
      </div>
      <SoundToggle />
    </SoundProvider>
  );
}
