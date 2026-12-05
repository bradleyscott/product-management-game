import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  createGame,
  getBeatForActor,
  getWorkOptions,
  hasNewBeat,
  performAction,
} from './engine/game';
import { loadGame, saveGame } from './engine/save';
import type { Action, ActorId, GameState } from './engine/types';
import { OfficeScene, type Ambience } from './game/OfficeScene';
import { ACTORS, getPlayerAvatar } from './engine/content';
import { Briefing } from './ui/Briefing';
import { CharacterSelect } from './ui/CharacterSelect';
import { CompanyBrief } from './ui/CompanyBrief';
import { Response } from './ui/Response';
import { PeopleHub } from './ui/PeopleHub';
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
  if (action.type === 'restart') return createGame(action.seed);
  return performAction(state, action);
}

type InterludeState = { target: ActorId | 'board' | 'meeting'; label: string };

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
  const [state, dispatch] = useReducer(reducer, undefined, initGame);
  const [interlude, setInterlude] = useState<InterludeState | null>(null);
  const [transition, setTransition] = useState<
    'sunset' | 'sunrise' | 'night' | null
  >(null);
  const [helpOpen, setHelpOpen] = useState(false);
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
  const stateRef = useRef(state);
  stateRef.current = state;
  const prevPhase = useRef(state.phase);
  const timers = useRef<number[]>([]);
  const afterInterlude = useRef<(() => void) | null>(null);

  const showShortcuts = keyboardMode;

  const clearTimers = () => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  };

  useEffect(() => {
    if (!sceneHost.current) return;
    const office = new OfficeScene(sceneHost.current, {
      onTalk: () => {},
      onBoard: () => {},
      onNotebook: () => {},
      onCoffee: () => {},
      onPrompt: () => {},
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

  const scenePaused = state.phase !== 'hub' && !interlude;

  useEffect(() => {
    officeRef.current?.setPaused(scenePaused);
  }, [scenePaused]);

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

  const talk = useCallback(
    (actor: ActorId) => {
      beginInterlude(
        actor,
        `Walking over to ${actor[0].toUpperCase()}${actor.slice(1)}…`,
        () => dispatch({ type: 'talk', actor }),
      );
    },
    [beginInterlude],
  );

  const goToWork = useCallback(() => {
    beginInterlude('board', 'Heading to the board…', () =>
      dispatch({ type: 'goToWork' }),
    );
  }, [beginInterlude]);

  const goToDemo = useCallback(() => {
    beginInterlude('meeting', 'Heading to the meeting…', () =>
      dispatch({ type: 'startDemo' }),
    );
  }, [beginInterlude]);

  const continueDebrief = useCallback(() => {
    const s = stateRef.current;
    if (s.slotsLeft > 0) {
      dispatch({ type: 'continueAfterDebrief' });
      return;
    }
    const target = s.day === 3 ? 'meeting' : 'board';
    const label =
      s.day === 3 ? 'Heading into the room…' : 'Heading to the board…';
    beginInterlude(target, label, () =>
      dispatch({ type: 'continueAfterDebrief' }),
    );
  }, [beginInterlude]);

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
      getWorkOptions,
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
        }`}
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

        {showOverlay && state.phase === 'hub' && (
          <PeopleHub
            state={state}
            showShortcuts={showShortcuts}
            onTalk={talk}
            onGoToWork={state.day === 3 ? goToDemo : goToWork}
          />
        )}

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
