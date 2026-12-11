import { useEffect, useRef, type RefObject } from 'react';
import { getPlayerAvatar } from '../engine/content';
import type { ActorId, GameState } from '../engine/types';
import { OfficeScene, type InteractPrompt } from '../game/OfficeScene';
import {
  ambienceFor,
  getStageFocus,
  isStagePhase,
  type StageTransition,
} from '../game/stage';

interface Handlers {
  onTalk: (actor: ActorId) => void;
  onBoard: () => void;
  onDesk: () => void;
  onCoffee: () => void;
  onPrompt: (prompt: InteractPrompt | null) => void;
}

interface Options {
  hostRef: RefObject<HTMLDivElement | null>;
  officeRef: RefObject<OfficeScene | null>;
  state: GameState;
  paused: boolean;
  desktopStage: boolean;
  transition: StageTransition | null;
  handlers: Handlers;
}

/**
 * Owns the three.js office lifecycle and keeps it in sync with the game state.
 * The scene is created once; handlers are read through a ref so the callbacks
 * never rebuild it.
 */
export function useOfficeScene({
  hostRef,
  officeRef,
  state,
  paused,
  desktopStage,
  transition,
  handlers,
}: Options): void {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!hostRef.current) return;
    const office = new OfficeScene(hostRef.current, {
      onTalk: (actor) => handlersRef.current.onTalk(actor),
      onBoard: () => handlersRef.current.onBoard(),
      onDesk: () => handlersRef.current.onDesk(),
      onCoffee: () => handlersRef.current.onCoffee(),
      onPrompt: (prompt) => handlersRef.current.onPrompt(prompt),
    });
    officeRef.current = office;
    return () => {
      office.dispose();
      officeRef.current = null;
    };
  }, [hostRef, officeRef]);

  useEffect(() => {
    officeRef.current?.setState(state);
  }, [officeRef, state]);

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
  }, [officeRef, state.playerAvatar]);

  useEffect(() => {
    officeRef.current?.setPaused(paused);
  }, [officeRef, paused]);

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
    officeRef,
    state.debrief?.actor,
    state.pending?.actor,
    state.phase,
    state.response?.actor,
  ]);

  useEffect(() => {
    officeRef.current?.setAmbience(
      ambienceFor(state.phase, state.day, transition),
    );
  }, [officeRef, state.day, state.phase, transition]);
}
