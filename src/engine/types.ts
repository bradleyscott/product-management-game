export type ActorId =
  | 'nadia'
  | 'priya'
  | 'tom'
  | 'iris'
  | 'marcus'
  | 'ruth'
  | 'dana';

export type Meter = 'team' | 'customer' | 'exec' | 'energy';
export type Column = 'now' | 'next' | 'later';
export type Tone = 'info' | 'good' | 'bad' | 'story';

export interface Card {
  id: string;
  title: string;
  owner: ActorId | 'you';
  column: Column;
  cost: number;
  progress: number;
  value: number;
  dueDay: number;
  tag: 'demo' | 'ops' | 'promise' | 'vision';
  note?: string;
  penalized?: boolean;
}

export interface LogEntry {
  id: number;
  text: string;
  tone: Tone;
  day: number;
  block: number;
}

export interface Effect {
  t:
    | 'meter'
    | 'risk'
    | 'debt'
    | 'fact'
    | 'card'
    | 'advance'
    | 'move'
    | 'flag'
    | 'log'
    | 'removeCard'
    | 'revealRisk';
  meter?: Meter;
  d?: number;
  id?: string;
  column?: Column;
  key?: string;
  value?: boolean | number | string;
  text?: string;
  tone?: Tone;
}

export interface ResolvedOption {
  label: string;
  hint?: string;
  effects: Effect[];
  next?: string;
  startConversation?: boolean;
  end?: boolean;
}

export interface Pending {
  id: string;
  actor: ActorId | 'you';
  speaker: string;
  role: string;
  text: string;
  options: ResolvedOption[];
  costsBlock: boolean;
  cancellable: boolean;
  foot?: string;
  slack?: boolean;
}

export interface World {
  breadthCount: number;
  trustFixCost: number;
  aiDemoCost: number;
  sliceCost: number;
  visionCost: number;
  visionWorthIt: boolean;
  consentArrives: boolean;
  incidentThreshold: number;
}

export interface GameState {
  seed: number;
  rng: number;
  world: World;
  day: number;
  block: number;
  meters: Record<Meter, number>;
  risk: number;
  designDebt: number;
  riskRevealed: boolean;
  cards: Card[];
  facts: Record<string, boolean>;
  flags: Record<string, boolean | number | string>;
  usedBeats: Record<string, boolean>;
  pending: Pending | null;
  log: LogEntry[];
  nextLogId: number;
  talkCount: Record<string, number>;
  coffeeUsedDay: number;
  ended: boolean;
  outcome?: Outcome;
  demoLine?: string;
}

export interface Outcome {
  archetype: string;
  grade: string;
  score: number;
  headline: string;
  demoLine: string;
  retro: { actor: string; role: string; line: string }[];
  lessons: string[];
}

export type Action =
  | { type: 'talk'; actor: ActorId }
  | { type: 'option'; index: number }
  | { type: 'work'; cardId: string }
  | { type: 'moveCard'; cardId: string; column: Column }
  | { type: 'coffee' }
  | { type: 'cancel' }
  | { type: 'reset'; seed: number };
