import type { ActorId, Outcome } from '../engine/types';

type SfxName =
  | 'select'
  | 'confirm'
  | 'blocked'
  | 'fact'
  | 'warning'
  | 'sunset'
  | 'sunrise'
  | 'step'
  | 'phone'
  | 'coffee';

type AmbienceKind = 'office' | 'demo';

interface VoiceProfile {
  base: number;
  wave: OscillatorType;
  filter: number;
}

/**
 * Short synthesized syllables, not recorded voices. Marcus sits lower;
 * Dana, Nadia, Priya, Iris and Ruth sit higher with different brightness.
 */
const VOICES: Record<ActorId, VoiceProfile> = {
  marcus: { base: 118, wave: 'square', filter: 900 },
  dana: { base: 178, wave: 'triangle', filter: 1350 },
  nadia: { base: 205, wave: 'triangle', filter: 1500 },
  priya: { base: 238, wave: 'square', filter: 1700 },
  iris: { base: 182, wave: 'sine', filter: 1300 },
  ruth: { base: 158, wave: 'triangle', filter: 1200 },
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let unlocked = false;
let desiredAmbience: AmbienceKind | null = null;
let voiceStep = 0;
let lastVoiceAt = 0;
let noiseBuffer: AudioBuffer | null = null;
let ambience: {
  kind: AmbienceKind;
  nodes: AudioScheduledSourceNode[];
  gains: GainNode[];
} | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined' || !unlocked) return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.8 : 0;
    master.connect(ctx.destination);
  }
  return ctx;
}

/** Call from a user gesture so mobile browsers allow audio later. */
export function primeAudio(): void {
  unlocked = true;
  const audio = getContext();
  if (audio && audio.state === 'suspended') void audio.resume();
  if (desiredAmbience) setAmbience(desiredAmbience);
}

export function setSoundEnabled(value: boolean): void {
  enabled = value;
  if (ctx && master) {
    master.gain.setTargetAtTime(value ? 0.8 : 0, ctx.currentTime, 0.02);
  }
}

function getNoiseBuffer(audio: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(audio.sampleRate * 2);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function scheduleTone(
  audio: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  type: OscillatorType,
  peak: number,
  endFrequency?: number,
): void {
  if (!master) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (endFrequency) {
    osc.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function scheduleNoise(
  audio: AudioContext,
  start: number,
  duration: number,
  filterFrequency: number,
  peak: number,
): void {
  if (!master) return;
  const source = audio.createBufferSource();
  source.buffer = getNoiseBuffer(audio);
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFrequency;
  filter.Q.value = 0.7;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(start);
  source.stop(start + duration + 0.02);
}

export function playSfx(name: SfxName): void {
  if (!enabled) return;
  const audio = getContext();
  if (!audio || !master) return;
  if (audio.state === 'suspended') void audio.resume();
  const t = audio.currentTime;

  switch (name) {
    case 'select':
      scheduleTone(audio, 880, t, 0.045, 'triangle', 0.035, 760);
      break;
    case 'confirm':
      scheduleTone(audio, 110, t, 0.13, 'sine', 0.032);
      scheduleTone(audio, 220, t, 0.09, 'triangle', 0.05);
      scheduleTone(audio, 330, t + 0.07, 0.11, 'triangle', 0.05);
      break;
    case 'blocked':
      scheduleTone(audio, 180, t, 0.045, 'square', 0.03);
      scheduleTone(audio, 140, t + 0.07, 0.055, 'square', 0.03);
      break;
    case 'fact':
      scheduleTone(audio, 660, t, 0.12, 'sine', 0.045);
      scheduleTone(audio, 880, t + 0.09, 0.16, 'sine', 0.045);
      break;
    case 'warning':
      scheduleTone(audio, 110, t, 0.18, 'sawtooth', 0.035, 90);
      scheduleTone(audio, 98, t + 0.17, 0.16, 'sawtooth', 0.028, 80);
      break;
    case 'sunset':
      scheduleTone(audio, 392, t, 0.22, 'triangle', 0.04);
      scheduleTone(audio, 330, t + 0.16, 0.24, 'triangle', 0.04);
      scheduleTone(audio, 262, t + 0.32, 0.3, 'triangle', 0.04);
      break;
    case 'sunrise':
      scheduleTone(audio, 330, t, 0.18, 'sine', 0.04);
      scheduleTone(audio, 392, t + 0.12, 0.2, 'sine', 0.04);
      scheduleTone(audio, 523, t + 0.24, 0.26, 'sine', 0.04);
      break;
    case 'step':
      scheduleNoise(audio, t, 0.05, 700, 0.02);
      break;
    case 'phone':
      scheduleTone(audio, 1200, t, 0.07, 'sine', 0.025);
      scheduleTone(audio, 1600, t + 0.08, 0.08, 'sine', 0.025);
      break;
    case 'coffee':
      scheduleNoise(audio, t, 0.25, 350, 0.02);
      scheduleTone(audio, 90, t, 0.3, 'sine', 0.018, 70);
      break;
  }
}

export function playSteps(): void {
  if (!enabled) return;
  const audio = getContext();
  if (!audio || !master) return;
  if (audio.state === 'suspended') void audio.resume();
  const t = audio.currentTime;
  scheduleNoise(audio, t, 0.05, 700, 0.02);
  scheduleNoise(audio, t + 0.16, 0.05, 650, 0.018);
  scheduleNoise(audio, t + 0.32, 0.05, 750, 0.016);
}

export function playGrade(grade: Outcome['grade']): void {
  if (!enabled) return;
  const audio = getContext();
  if (!audio || !master) return;
  if (audio.state === 'suspended') void audio.resume();
  const notes =
    grade === 'S'
      ? [523, 659, 784, 1046]
      : grade === 'A'
        ? [523, 659, 784]
        : grade === 'B'
          ? [440, 523]
          : grade === 'C'
            ? [392, 349]
            : [330, 262];
  const t = audio.currentTime;
  notes.forEach((frequency, index) => {
    scheduleTone(audio, frequency, t + index * 0.14, 0.3, 'triangle', 0.045);
  });
  if (grade === 'S' || grade === 'A') {
    scheduleTone(
      audio,
      notes[notes.length - 1] * 1.5,
      t + notes.length * 0.14,
      0.5,
      'sine',
      0.035,
    );
  }
}

export function playVoice(actor: ActorId): void {
  if (!enabled) return;
  const audio = getContext();
  if (!audio || !master) return;
  if (audio.state === 'suspended') void audio.resume();

  const now = audio.currentTime;
  if (now - lastVoiceAt < 0.055) return;
  lastVoiceAt = now;

  const profile = VOICES[actor] ?? VOICES.dana;
  const variation = [1, 0.94, 1.06, 0.98, 1.03, 0.96][voiceStep % 6];
  voiceStep += 1;
  const base = profile.base * variation;

  const osc = audio.createOscillator();
  const sub = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();

  osc.type = profile.wave;
  osc.frequency.setValueAtTime(base * 1.03, now);
  osc.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.055);

  sub.type = 'sine';
  sub.frequency.setValueAtTime(base * 0.5, now);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(profile.filter, now);
  filter.Q.value = 1.2;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.075, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

  osc.connect(filter);
  sub.connect(filter);
  filter.connect(gain);
  gain.connect(master);

  osc.start(now);
  sub.start(now);
  osc.stop(now + 0.07);
  sub.stop(now + 0.07);
}

export function setAmbience(kind: AmbienceKind | null): void {
  desiredAmbience = kind;
  if (!unlocked) return;
  if (ambience?.kind === kind) return;
  stopAmbience();
  if (!kind) return;
  const audio = getContext();
  if (!audio || !master) return;
  const now = audio.currentTime;
  const source = audio.createBufferSource();
  source.buffer = getNoiseBuffer(audio);
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = kind === 'demo' ? 520 : 260;
  filter.Q.value = 0.7;
  const gain = audio.createGain();
  const target = kind === 'demo' ? 0.026 : 0.012;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(target, now + 0.8);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(now);

  const nodes: AudioScheduledSourceNode[] = [source];
  const gains: GainNode[] = [gain];

  if (kind === 'office') {
    const hum = audio.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 58;
    const humGain = audio.createGain();
    humGain.gain.setValueAtTime(0.0001, now);
    humGain.gain.linearRampToValueAtTime(0.006, now + 0.8);
    hum.connect(humGain);
    humGain.connect(master);
    hum.start(now);
    nodes.push(hum);
    gains.push(humGain);
  }

  ambience = { kind, nodes, gains };
}

function stopAmbience(): void {
  if (!ambience) return;
  const audio = ctx;
  const old = ambience;
  ambience = null;
  if (!audio) return;
  const now = audio.currentTime;
  for (const gain of old.gains) {
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
    gain.gain.linearRampToValueAtTime(0.0001, now + 0.2);
  }
  for (const node of old.nodes) {
    try {
      node.stop(now + 0.25);
    } catch {
      // Already stopped.
    }
  }
}
