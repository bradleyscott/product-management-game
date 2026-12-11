import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  createGame,
  getBeatForActor,
  getCompletedBooked,
  getDayRequests,
  getNextBooked,
  getPendingBooked,
  getSmallTalkLine,
  getWorkOptions,
  hasNewBeat,
  isDanaIntro,
  performAction,
} from './engine/game';
import { loadGame, saveGame } from './engine/save';
import type { Action, ActorId, GameState } from './engine/types';
import {
  OfficeScene,
  type Ambience,
  type InteractPrompt,
} from './game/OfficeScene';
import { actionResetsUserZoom } from './game/zoom';
import { ACTORS, getPlayerAvatar } from './engine/content';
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
import {
  playSfx,
  primeAudio,
  setAmbience,
  setSoundEnabled as applySoundEnabled,
} from './ui/audio';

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
  target: ActorId | 'board' | 'meeting' | 'desk';
  label: string;
};

interface StageFocus {
  target: { x: number; z: number; y?: number };
  zoom: number;
}

function getStageFocus(state: GameState): StageFocus | null {
  const actorFocus = (actor: ActorId, zoom: number): StageFocus => {
    const spawn = ACTORS[actor].spawn;
    return { target: { x: spawn[0], y: 1.05, z: spawn[1] }, zoom };
  };

  if (state.phase === 'brief') {
    return { target: { x: 5.2, y: 1.05, z: 3.8 }, zoom: 2.5 };
  }
  if (state.phase === 'dialogue' && state.pending) {
    return actorFocus(state.pending.actor, 2.8);
  }
  if (state.phase === 'response' && state.response) {
    return actorFocus(state.response.actor, 2.8);
  }
  if (state.phase === 'debrief' && state.debrief?.actor) {
    return actorFocus(state.debrief.actor, 2.6);
  }
  if (state.phase === 'work') {
    return { target: { x: -9.4, y: 1.7, z: -1.1 }, zoom: 2.2 };
  }
  return null;
}

function getStageCaption(state: GameState): string | null {
  switch (state.phase) {
    case 'brief':
      return 'THE MEETING NOOK · DANA';
    case 'hub':
      return 'THE OFFICE · WIDE';
    case 'dialogue':
      return state.pending
        ? `IN CONVERSATION · ${state.pending.speaker.toUpperCase()}`
        : 'IN CONVERSATION';
    case 'response':
      return state.response
        ? `IN CONVERSATION · ${state.response.speaker.toUpperCase()}`
        : 'IN CONVERSATION';
    case 'debrief':
      return 'AFTER THE CONVERSATION';
    case 'work':
      return 'THE BOARD · IN FOCUS';
    default:
      return null;
  }
}

function isStagePhase(phase: GameState['phase']): boolean {
  return (
    phase === 'brief' ||
    phase === 'hub' ||
    phase === 'dialogue' ||
    phase === 'response' ||
    phase === 'debrief' ||
    phase === 'work'
  );
}

export default function App() {
  const [state, rawDispatch] = useReducer(reducer, undefined, initGame);
  const [interlude, setInterlude] = useState<InterludeState | null>(null);
  const [transition, setTransition] = useState<
    'sunset' | 'sunrise' | 'night' | null
  >(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [deskMenuOpen, setDeskMenuOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [prompt, setPrompt] = useState<InteractPrompt | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextToastId = useRef(1);
  const [keyboardMode, setKeyboardMode] = useState(() =>
    typeof window !== 'undefined'
      ? !window.matchMedia('(pointer: coarse)').matches
      : true,
  );
  const [desktopStage, setDesktopStage] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 1180px) and (pointer: fine)').matches
      : false,
  );
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem('table-stakes.sound') !== 'off';
    } catch {
      return true;
    }
  });
  const toggleSound = useCallback(() => {
    setSoundEnabled((on) => {
      const next = !on;
      // Apply immediately so a quick follow-up click cannot slip through.
      applySoundEnabled(next);
      if (next) {
        primeAudio();
        playSfx('select');
      }
      try {
        window.localStorage.setItem('table-stakes.sound', next ? 'on' : 'off');
      } catch {
        // Sound still works for this session if storage is unavailable.
      }
      return next;
    });
  }, []);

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
  const stateRef = useRef(state);
  stateRef.current = state;
  const prevPhase = useRef(state.phase);
  const timers = useRef<number[]>([]);
  const afterInterlude = useRef<(() => void) | null>(null);
  const sceneApi = useRef<{
    onTalk: (actor: ActorId) => void;
    onBoard: () => void;
    onDesk: () => void;
    onCoffee: () => void;
    onPrompt: (prompt: InteractPrompt | null) => void;
  } | null>(null);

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

  useEffect(() => {
    if (!sceneHost.current) return;
    const office = new OfficeScene(sceneHost.current, {
      onTalk: (actor) => sceneApi.current?.onTalk(actor),
      onBoard: () => sceneApi.current?.onBoard(),
      onDesk: () => sceneApi.current?.onDesk(),
      onCoffee: () => sceneApi.current?.onCoffee(),
      onPrompt: (prompt) => sceneApi.current?.onPrompt(prompt),
    });
    officeRef.current = office;
    return () => {
      office.dispose();
      officeRef.current = null;
    };
  }, []);

  useEffect(() => {
    officeRef.current?.setState(state);
  }, [state]);

  useEffect(() => {
    const avatar = getPlayerAvatar(state.playerAvatar);
    officeRef.current?.setPlayerLook({
      bodyColor: avatar.look.color,
      skin: avatar.look.skin,
      hair: avatar.look.hair,
      hairStyle: avatar.look.hairStyle,
      build: avatar.build,
      glasses: avatar.look.glasses,
      beard: avatar.look.beard,
      skirt: avatar.skirt,
      outfit: avatar.look.outfit,
    });
  }, [state.playerAvatar]);

  const scenePaused =
    (state.phase !== 'hub' && !interlude) ||
    calendarOpen ||
    deskMenuOpen ||
    notebookOpen;

  useEffect(() => {
    officeRef.current?.setPaused(scenePaused);
  }, [scenePaused]);

  useEffect(() => {
    if (state.phase !== 'hub') {
      setCalendarOpen(false);
      setDeskMenuOpen(false);
      setNotebookOpen(false);
    }
  }, [state.phase]);

  useEffect(() => {
    const office = officeRef.current;
    if (!office) return;
    const active = desktopStage && isStagePhase(state.phase);
    office.setStageMode(active);
    if (!active) {
      office.setStageFocus(null);
      return;
    }
    const focus = getStageFocus(state);
    office.setStageFocus(focus?.target ?? null, focus?.zoom ?? 1);
  }, [
    desktopStage,
    state.phase,
    state.pending?.actor,
    state.response?.actor,
    state.debrief?.actor,
  ]);

  useEffect(() => {
    const ambience: Ambience =
      transition === 'sunset'
        ? 'sunset'
        : transition === 'night'
          ? 'night'
          : transition === 'sunrise'
            ? 'sunrise'
            : state.phase === 'brief'
              ? 'morning'
              : state.phase === 'recap' ||
                  state.phase === 'arrival' ||
                  state.phase === 'demo' ||
                  state.day === 3
                ? 'sunset'
                : state.phase === 'ended'
                  ? 'night'
                  : 'day';
    officeRef.current?.setAmbience(ambience);
  }, [state.phase, transition]);

  useEffect(() => {
    saveGame(state);
  }, [state]);

  useEffect(() => {
    setSoundEnabled(soundEnabled);
    try {
      window.localStorage.setItem(
        'table-stakes.sound',
        soundEnabled ? 'on' : 'off',
      );
    } catch {
      // Sound still works for this session if storage is unavailable.
    }
  }, [soundEnabled]);

  useEffect(() => {
    const unlock = () => primeAudio();
    const onVisible = () => {
      if (document.visibilityState === 'visible') primeAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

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

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onReduce = () => setReducedMotion(reduce.matches);
    const fine = window.matchMedia('(pointer: fine)');
    const onFine = () => setKeyboardMode(fine.matches);
    const onKey = () => setKeyboardMode(true);
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === 'touch') setKeyboardMode(false);
    };
    reduce.addEventListener('change', onReduce);
    fine.addEventListener('change', onFine);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      reduce.removeEventListener('change', onReduce);
      fine.removeEventListener('change', onFine);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  useEffect(() => {
    const stage = window.matchMedia('(min-width: 1180px) and (pointer: fine)');
    const onChange = () => setDesktopStage(stage.matches);
    onChange();
    stage.addEventListener('change', onChange);
    return () => stage.removeEventListener('change', onChange);
  }, []);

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
    if (!soundEnabled) {
      setAmbience(null);
      return;
    }
    if (state.phase === 'arrival' || state.phase === 'demo') {
      setAmbience('demo');
    } else if (state.phase === 'ended') {
      setAmbience(null);
    } else {
      setAmbience('office');
    }
  }, [soundEnabled, state.phase]);

  useEffect(() => {
    if (!soundEnabled || state.phase !== 'hub') return;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          if (document.visibilityState === 'visible') {
            playSfx(Math.random() < 0.55 ? 'phone' : 'coffee');
          }
          schedule();
        },
        26000 + Math.random() * 24000,
      );
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [soundEnabled, state.phase]);

  useEffect(() => {
    if (helpOpen) return;
    const timer = window.setTimeout(() => {
      const active = document.querySelector<HTMLElement>('[data-autofocus]');
      active?.focus();
    }, 0);
    timers.current.push(timer);
  }, [helpOpen]);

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
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen, transition, toggleSound]);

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

  const talkNow = useCallback(
    (actor: ActorId) => {
      const s = stateRef.current;
      if (s.phase !== 'hub') return;
      if (!s.danaBriefed) {
        if (actor === 'dana') {
          dispatch({ type: 'talk', actor });
        } else {
          showToast(getSmallTalkLine(s, actor), 'story');
        }
        return;
      }
      if (actor === 'dana') {
        showToast(getSmallTalkLine(s, actor), 'story');
        return;
      }
      if (s.slotsLeft <= 0) {
        showToast('No conversations left today. The board is next.', 'story');
        return;
      }
      if (getNextBooked(s) !== actor) {
        showToast(getSmallTalkLine(s, actor), 'story');
        return;
      }
      dispatch({ type: 'talk', actor });
    },
    [showToast],
  );

  const talk = useCallback(
    (actor: ActorId) => {
      const s = stateRef.current;
      if (s.phase !== 'hub') return;
      if (!s.danaBriefed && actor === 'dana') {
        beginInterlude('meeting', 'Heading to Dana…', () =>
          dispatch({ type: 'talk', actor: 'dana' }),
        );
        return;
      }
      if (!s.danaBriefed || actor === 'dana') {
        showToast(getSmallTalkLine(s, actor), 'story');
        return;
      }
      if (s.slotsLeft <= 0) {
        showToast('No conversations left today. The board is next.', 'story');
        return;
      }
      if (getNextBooked(s) !== actor) {
        showToast(getSmallTalkLine(s, actor), 'story');
        return;
      }
      beginInterlude(
        actor,
        `Walking over to ${actor[0].toUpperCase()}${actor.slice(1)}…`,
        () => dispatch({ type: 'talk', actor }),
      );
    },
    [beginInterlude, showToast],
  );

  const goToDana = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'hub') return;
    if (s.danaBriefed) {
      showToast(getSmallTalkLine(s, 'dana'), 'story');
      return;
    }
    beginInterlude('meeting', 'Heading to Dana…', () =>
      dispatch({ type: 'talk', actor: 'dana' }),
    );
  }, [beginInterlude, showToast]);

  const openCalendar = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'hub') return;
    if (!s.danaBriefed) {
      showToast('Dana is waiting for you at the meeting nook.', 'story');
      return;
    }
    if (s.slotsLeft <= 0) {
      showToast(
        s.day === 3
          ? 'The conversations are done. Cedar & Salt is next.'
          : 'The conversations are done. The board is next.',
        'story',
      );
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
      showToast('Dana is waiting for you at the meeting nook.', 'story');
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
      showToast(
        s.day === 3
          ? 'The conversations are done. Cedar & Salt is next.'
          : 'The conversations are done. The board is next.',
        'story',
      );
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
      showToast('Dana is waiting for you at the meeting nook.', 'story');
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

  sceneApi.current = {
    onTalk: talkNow,
    onBoard: handleBoard,
    onDesk: handleDesk,
    onCoffee: handleCoffee,
    onPrompt: setPrompt,
  };

  const goToWork = useCallback(() => {
    beginInterlude('board', 'Heading to the board…', () =>
      dispatch({ type: 'goToWork' }),
    );
  }, [beginInterlude]);

  const goToDemo = useCallback(() => {
    enterDemoSequence(() => dispatch({ type: 'startDemo' }));
  }, [enterDemoSequence]);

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

  return (
    <SoundProvider enabled={soundEnabled} onToggle={toggleSound}>
      <div
        className={`game-root phase-${state.phase} ${
          stageActive ? 'is-stage' : ''
        } ${state.phase === 'hub' && !calendarOpen ? 'has-compact-plan' : ''}`}
        style={{ '--plan-height': `${planHeight}px` } as CSSProperties}
      >
        <div ref={sceneHost} className="scene-host" />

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
            showShortcuts={showShortcuts}
            onChoose={(ids) => dispatch({ type: 'chooseFocus', ids })}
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
