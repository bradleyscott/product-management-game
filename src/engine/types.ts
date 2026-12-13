export type ActorId = 'nadia' | 'priya' | 'iris' | 'marcus' | 'ruth' | 'dana';

export type Tone = 'info' | 'good' | 'bad' | 'story';

export type Phase =
  | 'character'
  | 'company'
  | 'brief'
  | 'hub'
  | 'dialogue'
  | 'response'
  | 'debrief'
  | 'work'
  | 'recap'
  | 'arrival'
  | 'demo'
  | 'ended';

export interface Effect {
  t: 'fact' | 'flag' | 'log';
  id?: string;
  key?: string;
  value?: boolean | number | string;
  text?: string;
  tone?: Tone;
}

export interface ResolvedOption {
  label: string;
  hint?: string;
  effects: Effect[];
  response?: string;
  signOff?: boolean;
}

export interface ResponseData {
  actor: ActorId;
  speaker: string;
  role: string;
  text: string;
  debrief: DebriefData;
}

export interface Pending {
  id: string;
  actor: ActorId;
  speaker: string;
  role: string;
  text: string;
  options: ResolvedOption[];
}

export interface DebriefData {
  actor?: ActorId;
  speaker: string;
  title: string;
  text: string;
  fact?: { id: string; title: string; body: string };
  /** A legal/risk consequence, not just a fact learned. */
  warning?: boolean;
  next: string;
}

export interface FactRecord {
  id: string;
  title: string;
  body: string;
  actor: ActorId;
  source: string;
  day?: number;
  updatedFrom?: string;
}

export interface RecapData {
  day: number;
  workTitle: string;
  workResult: string;
  facts: FactRecord[];
  openQuestions: { actor: ActorId; name: string; question: string }[];
  assets: string[];
  tomorrow: { actor: ActorId; name: string }[];
}

export interface ScorePart {
  label: string;
  points: number;
}

export interface Outcome {
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  archetype: string;
  headline: string;
  demoText: string;
  score: number;
  breakdown: ScorePart[];
  retro: string[];
  lessons: string[];
  nextSteps: string[];
}

export interface LogEntry {
  id: number;
  text: string;
  tone: Tone;
  day: number;
}

export interface GameState {
  seed: number;
  playerName: string;
  playerAvatar: string;
  day: number;
  phase: Phase;
  slotsLeft: number;
  slotsTotal: number;
  /** The day's booked conversations, in the order they will happen. */
  booked: ActorId[];
  /** True once Dana has given the opening brief. */
  danaBriefed: boolean;
  facts: Record<string, boolean>;
  /** Facts in the order the player learned them, for the desk notebook. */
  factsLearned: string[];
  /** The day each fact was learned, for notebook provenance. */
  factDays?: Record<string, number>;
  flags: Record<string, boolean | number | string>;
  /** How many times you have spoken to each person. 0 = first, 1 = follow-up. */
  talked: Record<string, number>;
  pending: Pending | null;
  response: ResponseData | null;
  debrief: DebriefData | null;
  recap: RecapData | null;
  workProgress: Record<string, number>;
  workDone: string[];
  /** Option ids committed on the most recent day, used to carry open questions forward. */
  lastWorkIds?: string[];
  dayFacts: string[];
  dayWorkTitle?: string;
  dayWorkResult?: string;
  briefing: string;
  interruption?: string;
  framing?: string;
  outcome?: Outcome;
  log: LogEntry[];
  nextLogId: number;
  ended: boolean;
}

export type Action =
  | { type: 'chooseCharacter'; name: string; avatar: string }
  | { type: 'continueCompany' }
  | { type: 'finishResponse' }
  | { type: 'start' }
  | { type: 'scheduleConversations'; actors: ActorId[] }
  | { type: 'talk'; actor: ActorId }
  | { type: 'option'; index: number }
  | { type: 'leave' }
  | { type: 'continueAfterDebrief' }
  | { type: 'goToWork' }
  | { type: 'leaveWork' }
  | { type: 'chooseFocus'; ids: string[] }
  | { type: 'nextDay' }
  | { type: 'startDemo' }
  | { type: 'enterDemo' }
  | { type: 'chooseFraming'; id: string }
  | { type: 'restart'; seed: number };
