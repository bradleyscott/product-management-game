import type { ActorId, Card, Effect, GameState, Meter } from './types';

export type HairStyle =
  | 'short'
  | 'curly'
  | 'bun'
  | 'ponytail'
  | 'long'
  | 'locs'
  | 'bob'
  | 'undercut';

export type Outfit = 'shirt' | 'blazer' | 'hoodie';

export interface PortraitLook {
  name: string;
  color: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  glasses?: boolean;
  beard?: boolean;
  outfit?: Outfit;
}

export interface ActorInfo extends PortraitLook {
  role: string;
  short: string;
  greeting: string;
  build?: number;
  skirt?: boolean;
  spawn: [number, number];
  home: string;
}

export const PLAYER_PORTRAIT: PortraitLook = {
  name: 'You',
  color: '#2f7d6d',
  skin: '#c08a68',
  hair: '#2f211b',
  hairStyle: 'short',
  outfit: 'shirt',
};

export const ACTORS: Record<ActorId, ActorInfo> = {
  nadia: {
    name: 'Nadia',
    role: 'Customer Success Lead',
    short: 'CS',
    greeting:
      "Nadia looks up from her phone, then at you. 'Got a minute? It's about Meridian.'",
    color: '#e8a15c',
    skin: '#c08a66',
    hair: '#2b1d18',
    hairStyle: 'curly',
    build: 1.04,
    skirt: true,
    spawn: [4.4, 1.0],
    home: 'Kitchen',
  },
  priya: {
    name: 'Priya',
    role: 'Staff Engineer',
    short: 'ENG',
    greeting:
      'Priya has one headphone off and a wall of red tests on the monitor. She looks up.',
    color: '#6f8cff',
    skin: '#b57d5e',
    hair: '#141018',
    hairStyle: 'long',
    build: 0.94,
    glasses: true,
    outfit: 'blazer',
    spawn: [-1.4, -3.0],
    home: 'Platform desk',
  },
  tom: {
    name: 'Tom',
    role: 'Product Designer',
    short: 'DES',
    greeting:
      'Tom is three markers into a whiteboard sketch. He turns, still holding one.',
    color: '#d96c8a',
    skin: '#e7b99a',
    hair: '#b5652f',
    hairStyle: 'short',
    build: 0.95,
    glasses: true,
    beard: true,
    outfit: 'hoodie',
    spawn: [-6.5, -1.4],
    home: 'Whiteboard',
  },
  iris: {
    name: 'Iris',
    role: 'Data Scientist',
    short: 'DATA',
    greeting:
      "Iris is watching a graph that hasn't moved in a while.",
    color: '#58c2a9',
    skin: '#a87256',
    hair: '#1c1612',
    hairStyle: 'locs',
    build: 1.0,
    spawn: [1.9, -3.0],
    home: 'Data corner',
  },
  marcus: {
    name: 'Marcus',
    role: 'Sales Lead',
    short: 'SALES',
    greeting:
      'Marcus is on a call, waving you over.',
    color: '#b7d34c',
    skin: '#d2a17c',
    hair: '#1e1a17',
    hairStyle: 'undercut',
    build: 1.12,
    beard: true,
    outfit: 'blazer',
    spawn: [5.7, -3.0],
    home: 'Sales desk',
  },
  ruth: {
    name: 'Ruth',
    role: 'Privacy Counsel',
    short: 'LEGAL',
    greeting:
      'Ruth has a folder marked DEMO DATA open on the table.',
    color: '#b08bd9',
    skin: '#d9a982',
    hair: '#c9c3b8',
    hairStyle: 'bob',
    build: 0.95,
    glasses: true,
    skirt: true,
    spawn: [3.4, 3.9],
    home: 'Meeting nook',
  },
  dana: {
    name: 'Dana',
    role: 'VP Product',
    short: 'VP',
    greeting:
      'Dana looks up from her laptop.',
    color: '#e6d3a3',
    skin: '#a87256',
    hair: '#2a1a14',
    hairStyle: 'bun',
    build: 1.0,
    outfit: 'blazer',
    spawn: [8.4, -4.6],
    home: 'Corner office',
  },
};

export const CARD_DEFS: Record<string, Omit<Card, 'progress'>> = {
  'ai-demo': {
    id: 'ai-demo',
    title: 'AI triage demo',
    owner: 'priya',
    column: 'now',
    cost: 2,
    value: 35,
    dueDay: 3,
    tag: 'demo',
    note: 'The core demo. Without this, there is no Wednesday.',
  },
  'trust-fix': {
    id: 'trust-fix',
    title: 'Fix the confidence scores',
    owner: 'priya',
    column: 'now',
    cost: 2,
    value: 30,
    dueDay: 3,
    tag: 'demo',
    note: 'The honest version of the demo. Unglamorous, load-bearing.',
  },
  'onboarding-slice': {
    id: 'onboarding-slice',
    title: 'Onboarding: tiny but delightful',
    owner: 'tom',
    column: 'now',
    cost: 2,
    value: 30,
    dueDay: 3,
    tag: 'demo',
    note: 'Most of the feeling, a third of the cost.',
  },
  'onboarding-vision': {
    id: 'onboarding-vision',
    title: 'Onboarding: the full vision',
    owner: 'tom',
    column: 'now',
    cost: 4,
    value: 45,
    dueDay: 3,
    tag: 'vision',
    note: 'Beautiful. Three weeks. It is Wednesday.',
  },
  'onboarding-min': {
    id: 'onboarding-min',
    title: 'Fix the confusing button',
    owner: 'tom',
    column: 'now',
    cost: 1,
    value: 8,
    dueDay: 3,
    tag: 'demo',
    note: 'Cheap. Tom hates it. It shows.',
  },
  'meridian-tuning': {
    id: 'meridian-tuning',
    title: 'Meridian bespoke tuning',
    owner: 'priya',
    column: 'now',
    cost: 2,
    value: 12,
    dueDay: 2,
    tag: 'promise',
    note: 'Helps three accounts. May quietly hurt everyone else.',
  },
  'investigate-fp': {
    id: 'investigate-fp',
    title: 'Dig into the false positives',
    owner: 'you',
    column: 'now',
    cost: 1,
    value: 15,
    dueDay: 2,
    tag: 'ops',
    note: 'Find the root cause before you fix the symptom.',
  },
  'privacy-anonymize': {
    id: 'privacy-anonymize',
    title: 'Anonymise the demo data',
    owner: 'you',
    column: 'now',
    cost: 1,
    value: 10,
    dueDay: 2,
    tag: 'ops',
    note: 'Unglamorous. Keeps legal — and customers — happy.',
  },
  'synthetic-data': {
    id: 'synthetic-data',
    title: 'Synthetic demo data',
    owner: 'you',
    column: 'now',
    cost: 1,
    value: 15,
    dueDay: 2,
    tag: 'ops',
    note: 'Safe. Slightly less real. Needs a disclaimer.',
  },
  'sso-promise': {
    id: 'sso-promise',
    title: 'SSO commitment',
    owner: 'priya',
    column: 'now',
    cost: 3,
    value: 18,
    dueDay: 3,
    tag: 'promise',
    note: 'A promise you probably cannot keep.',
  },
  'board-preread': {
    id: 'board-preread',
    title: 'Board pre-read',
    owner: 'you',
    column: 'next',
    cost: 1,
    value: 12,
    dueDay: 2,
    tag: 'ops',
    note: 'Dana needs it by 5pm Tuesday.',
  },
  incident: {
    id: 'incident',
    title: 'Contain the false-positive incident',
    owner: 'nadia',
    column: 'now',
    cost: 1,
    value: 15,
    dueDay: 3,
    tag: 'ops',
    note: 'The bill for ignoring the signal.',
  },
};

export const FACT_INFO: Record<string, { title: string; body: string }> = {
  breadth_checked: {
    title: 'Loud is not broad',
    body: "Nadia's accounts are a handful of the portfolio. Real, urgent, and not automatically representative.",
  },
  fp_concentrated: {
    title: 'One noisy format',
    body: "The false positives cluster in Meridian's data format. A bespoke fix helps them and quietly hurts everyone else.",
  },
  meridian_renewal: {
    title: 'Meridian renews in three weeks',
    body: 'The biggest account is also the loudest. That does not make every request a portfolio priority.',
  },
  confidence_scores_broken: {
    title: 'Confidence scores are broken',
    body: "For Meridian's data, the model's confidence scores do not mean what the UI says they mean. Fixing it takes two days.",
  },
  priya_advice: {
    title: 'Ask the engineer',
    body: 'Priya would fix the scores and demo the honest version. Sometimes the best roadmap input is the person who has to build it.',
  },
  metric_definition: {
    title: 'Define trustworthy',
    body: 'Trustworthy means a store manager can act on a flag without checking twice. Not a model confidence average.',
  },
  fp_by_account: {
    title: 'The data by account',
    body: 'False positives are concentrated in a handful of accounts, not spread across the portfolio.',
  },
  onboarding_churn_driver: {
    title: 'The real churn driver',
    body: "Meridian's usage fell 22% after the flags got noisy. Onboarding and trust, not accuracy, are what renew the account.",
  },
  meridian_real_need: {
    title: 'What Meridian actually needs',
    body: 'Adoption, not SSO. Marcus is selling a login button to a team that stopped opening the alerts.',
  },
  privacy_risk: {
    title: 'Live data is not demo data',
    body: "Meridian's incident reports need consent or anonymisation before they can appear in a demo.",
  },
  consent_granted: {
    title: 'Consent, with conditions',
    body: 'Meridian will allow the demo if store names are removed.',
  },
  tom_value_density: {
    title: 'Most of the feeling, a third of the cost',
    body: "Tom's slice captures about 80% of the onboarding vision for a fraction of the build.",
  },
  metric_theater: {
    title: 'Metric theatre',
    body: 'A number chosen for the room is not the same as a number chosen for the decision.',
  },
  onboarding_is_key: {
    title: 'The room wants the onboarding story',
    body: 'Dana and Meridian both care about adoption. The demo needs a human story, not just a model score.',
  },
};

export interface FieldNote {
  id: string;
  title: string;
  body: string;
  unlocked: (s: GameState) => boolean;
}

export const FIELD_NOTES: FieldNote[] = [
  {
    id: 'focus',
    title: 'Every yes is a no',
    body: 'Your calendar is the roadmap. A WIP limit is how you protect the work that matters.',
    unlocked: (s) => s.day >= 1,
  },
  {
    id: 'loud',
    title: 'Loud is not broad',
    body: "One customer's urgency is data, not a mandate. Ask how many, then ask what the others need.",
    unlocked: (s) => !!s.facts.breadth_checked,
  },
  {
    id: 'scope',
    title: 'Scope is a negotiation',
    body: 'You rarely get to choose between the dream and nothing. The good version is usually a third option you have to argue for.',
    unlocked: (s) => !!s.flags.tom_negotiated || !!s.flags.tom_overridden,
  },
  {
    id: 'delay',
    title: 'The bill arrives later',
    body: 'Shortcuts that buy the demo usually cost the quarter. Watch what you borrow against.',
    unlocked: (s) => s.day >= 2,
  },
  {
    id: 'estimates',
    title: 'Estimates are conversations',
    body: "An estimate is a hypothesis about uncertainty. The PM's job is to shrink the uncertainty, not to demand a better number.",
    unlocked: (s) => !!s.facts.confidence_scores_broken,
  },
];

// effect helpers
const m = (meter: Meter, d: number): Effect => ({ t: 'meter', meter, d });
const risk = (d: number): Effect => ({ t: 'risk', d });
const debt = (d: number): Effect => ({ t: 'debt', d });
const f = (id: string): Effect => ({ t: 'fact', id });
const c = (id: string, column?: Card['column']): Effect => ({ t: 'card', id, column });
const adv = (id: string, d = 1): Effect => ({ t: 'advance', id, d });
const fl = (key: string, value: boolean | number | string = true): Effect => ({
  t: 'flag',
  key,
  value,
});
const log = (text: string, tone: Effect['tone'] = 'info'): Effect => ({
  t: 'log',
  text,
  tone,
});
const rm = (id: string): Effect => ({ t: 'removeCard', id });

interface OptionDef {
  label: string;
  hint?: string;
  effects: Effect[];
  next?: string;
  startConversation?: boolean;
  end?: boolean;
  requires?: (s: GameState) => boolean;
}

interface BeatDef {
  id: string;
  actor: ActorId;
  day?: number | number[];
  text: string | ((s: GameState) => string);
  options: OptionDef[] | ((s: GameState) => OptionDef[]);
  free?: boolean;
  followUp?: boolean;
  requires?: (s: GameState) => boolean;
}

export type { BeatDef, OptionDef };

const cardDone = (s: GameState, id: string): boolean => {
  const card = s.cards.find((x) => x.id === id);
  return !!card && card.progress >= card.cost;
};

const hasCard = (s: GameState, id: string): boolean =>
  s.cards.some((x) => x.id === id);

export const BEATS: BeatDef[] = [
  // ---------------------------------------------------------------- Monday
  {
    id: 'intro',
    actor: 'dana',
    day: 1,
    free: true,
    text: "Morning. Meridian Retail is coming to Wednesday's demo. Biggest renewal of the quarter. The AI triage needs to sing. You've got this.",
    options: [
      {
        label: 'Open the office',
        effects: [
          log('Nadia is waving you over by the kitchen.', 'story'),
          fl('intro_done'),
        ],
      },
    ],
  },
  {
    id: 'nadia-d1',
    actor: 'nadia',
    day: 1,
    text: "There you are. A few of my accounts say the AI triage is unusable — false positives everywhere. Meridian renews in three weeks. I need an answer today.",
    options: [
      {
        label: 'How many accounts is that, exactly?',
        hint: 'A number is a kind of truth.',
        effects: [m('customer', -2), fl('asked_breadth')],
        next: 'nadia-d1-numbers',
      },
      {
        label: 'Which account is renewing?',
        effects: [m('customer', 2), f('meridian_renewal')],
        next: 'nadia-d1-numbers',
      },
      {
        label: 'Send me the specifics. I will dig in today.',
        effects: [
          m('customer', 6),
          c('investigate-fp'),
          fl('nadia_tickets'),
          log('Nadia forwards you 43 tickets. The subject lines all rhyme.', 'info'),
        ],
      },
      {
        label: 'I will get Priya on it.',
        hint: 'A yes is a card.',
        effects: [
          m('customer', 8),
          c('meridian-tuning'),
          risk(6),
          fl('promised_meridian_fix'),
          log('You promised a Meridian fix. A card appears on the wall with a suspiciously wide estimate.', 'story'),
        ],
      },
      {
        label: 'That is not demo scope.',
        effects: [
          m('customer', -10),
          risk(4),
          fl('nadia_dismissed'),
          log('Nadia nods, writes something down, and does not finish the sentence.', 'bad'),
        ],
      },
    ],
  },
  {
    id: 'nadia-d1-numbers',
    actor: 'nadia',
    day: 1,
    followUp: true,
    text: (s) =>
      s.world.breadthCount <= 3
        ? 'Three. Out of twelve. But they are the big ones — Meridian alone is a fifth of our revenue.'
        : `It was three. Now it is ${s.world.breadthCount}. It is spreading. Meridian alone is a fifth of our revenue.`,
    options: [
      {
        label: 'So it is a loud minority. What do the other nine say?',
        effects: [
          f('breadth_checked'),
          f('fp_concentrated'),
          log('Most accounts are fine. The noisy flags cluster in Meridian\'s data format.', 'story'),
        ],
      },
      {
        label: 'Meridian is the renewal. That changes the priority.',
        effects: [f('meridian_renewal'), m('customer', 2)],
      },
      {
        label: 'Thanks. I will come back to you.',
        effects: [],
      },
    ],
  },
  {
    id: 'priya-d1',
    actor: 'priya',
    day: 1,
    text: 'The demo? Yeah. It will be fine.',
    options: [
      {
        label: 'What is on your screen?',
        hint: 'The tell is the wall of red.',
        effects: [
          m('team', 4),
          f('confidence_scores_broken'),
          c('trust-fix'),
          fl('priya_probed'),
        ],
        next: 'priya-d1-truth',
      },
      {
        label: 'Can we ship by Wednesday?',
        effects: [
          m('team', -2),
          risk(6),
          fl('false_confidence'),
          log('Priya says "sure" without looking away from the screen. Her jaw is tight.', 'bad'),
        ],
      },
      {
        label: 'What do you need from me?',
        effects: [
          m('team', 6),
          f('confidence_scores_broken'),
          c('trust-fix'),
          fl('priya_probed'),
        ],
        next: 'priya-d1-truth',
      },
      {
        label: 'I need the demo to look good.',
        effects: [
          m('team', -6),
          risk(5),
          fl('priya_disengaged'),
          log('"Sure." She puts her headphones back on.', 'bad'),
        ],
      },
    ],
  },
  {
    id: 'priya-d1-truth',
    actor: 'priya',
    day: 1,
    followUp: true,
    text: "Confidence scores are broken for Meridian's data format. A proper fix is two days. I can hide it, or we can fix it and demo the honest version.",
    options: [
      {
        label: 'Fix it. We demo the honest version.',
        effects: [
          m('team', 5),
          fl('honest_demo'),
          adv('trust-fix', 1),
          log('Priya looks up properly for the first time this morning.', 'good'),
        ],
      },
      {
        label: 'Hide it. We fix it after Wednesday.',
        effects: [
          m('team', -3),
          risk(10),
          fl('hid_scores'),
          log('You borrow against Wednesday.', 'bad'),
        ],
      },
      {
        label: 'Can you do both?',
        effects: [
          m('team', -5),
          risk(6),
          fl('overcommitted_eng'),
          log('"Both." She says it like a question.', 'bad'),
        ],
      },
    ],
  },
  {
    id: 'tom-d1',
    actor: 'tom',
    day: 1,
    text: 'The onboarding is a spreadsheet with a smile. Give me three weeks and I will make the first five minutes sing — guided setup, sample data, a moment of delight when their first alert fires.',
    options: [
      {
        label: 'What is the smallest version that still makes it sing?',
        hint: 'Negotiate with the craft, not against it.',
        effects: [
          fl('tom_negotiated'),
          c('onboarding-slice'),
          m('team', 4),
          f('tom_value_density'),
          log('Tom sketches a four-day version. It has one moment of delight, not five.', 'good'),
        ],
      },
      {
        label: 'Three weeks. Let us do it right.',
        effects: [
          fl('tom_vision_approved'),
          c('onboarding-vision'),
          m('team', 8),
          log('Tom is thrilled. The board is now carrying a three-week bet into a Wednesday demo.', 'story'),
        ],
      },
      {
        label: 'Just fix the confusing button.',
        effects: [
          fl('tom_overridden'),
          c('onboarding-min'),
          m('team', -6),
          debt(10),
          log('"Right. The button." Tom closes his notebook.', 'bad'),
        ],
      },
      {
        label: 'Show me a one-day prototype and we will decide.',
        effects: [fl('tom_spike')],
        next: 'tom-d1-spike',
      },
      {
        label: 'Not this week. Next quarter.',
        effects: [
          fl('tom_deferred'),
          m('team', -4),
          debt(6),
          log('Tom nods. The whiteboard stays covered.', 'bad'),
        ],
      },
    ],
  },
  {
    id: 'tom-d1-spike',
    actor: 'tom',
    day: 1,
    followUp: true,
    text: (s) =>
      s.world.visionWorthIt
        ? 'The prototype works. But the magic is in the two weeks I would cut — the guided setup is what actually changes behaviour. The slice gets maybe half the value.'
        : 'The prototype makes the sample-data moment work. The full vision is still three weeks. But this slice gets eighty percent of the feeling.',
    options: [
      {
        label: 'Then let us do the slice.',
        effects: [
          fl('tom_negotiated'),
          c('onboarding-slice'),
          m('team', 5),
          f('tom_value_density'),
        ],
      },
      {
        label: 'Approve the vision.',
        effects: [
          fl('tom_vision_approved'),
          c('onboarding-vision'),
          m('team', 8),
          log('Tom goes back to the big sketch, happier and three weeks poorer.', 'story'),
        ],
      },
      {
        label: 'Just fix the button.',
        effects: [
          fl('tom_overridden'),
          c('onboarding-min'),
          m('team', -6),
          debt(10),
        ],
      },
    ],
  },
  {
    id: 'iris-d1',
    actor: 'iris',
    day: 1,
    text: "You want a number for 'trustworthy.' Trustworthy to whom? The model's average confidence is 0.6. That number means nothing without a frame.",
    options: [
      {
        label: 'What would make a store manager trust a flag?',
        effects: [
          f('metric_definition'),
          m('exec', 3),
          log('Iris writes one sentence on the glass: "They can act without checking twice."', 'good'),
        ],
      },
      {
        label: 'Pull the false-positive rate by account.',
        effects: [
          f('fp_by_account'),
          f('breadth_checked'),
          m('team', 3),
          fl('iris_data'),
          log('Iris pulls the data. The problem is real, and it is concentrated.', 'story'),
        ],
      },
      {
        label: 'Just give me a number for the demo.',
        effects: [
          f('metric_theater'),
          m('exec', 4),
          m('team', -4),
          risk(5),
          log('Iris gives you a number. It is technically true and completely useless.', 'bad'),
        ],
      },
      {
        label: 'Is onboarding or AI accuracy the bigger churn driver?',
        effects: [
          f('onboarding_churn_driver'),
          fl('onboarding_is_key'),
          m('team', 2),
          log('"Onboarding," Iris says, without hesitating. "They stopped opening the alerts."', 'story'),
        ],
      },
    ],
  },
  {
    id: 'marcus-d1',
    actor: 'marcus',
    day: 1,
    text: "Meridian's coming Wednesday. If I can tell them SSO is on the roadmap, they will renew. Can I?",
    options: [
      {
        label: 'Yes. Tell them it is coming.',
        effects: [
          fl('overpromised'),
          c('sso-promise'),
          m('exec', 8),
          risk(8),
          log('Marcus grins. Somewhere, Priya gets a new card she did not ask for.', 'bad'),
        ],
      },
      {
        label: 'No. We are not promising dates we cannot hit.',
        effects: [
          m('exec', -8),
          m('team', 4),
          fl('said_no_sales'),
          log('Marcus blinks. "Okay. I will sell what we have."', 'info'),
        ],
      },
      {
        label: 'What does Meridian actually need to renew?',
        effects: [
          f('meridian_real_need'),
          m('customer', 4),
          log('"Honestly? Their teams stopped using it. SSO is just the thing they asked for."', 'story'),
        ],
      },
      {
        label: 'I will get back to you after I talk to Priya.',
        effects: [fl('marcus_waiting'), m('exec', -2)],
      },
    ],
  },
  {
    id: 'ruth-d1',
    actor: 'ruth',
    day: [1, 2],
    text: "The demo dataset includes Meridian's live incident reports. We cannot show that without written consent or anonymisation. Which are we doing?",
    options: [
      {
        label: 'Anonymise it. I will take the block.',
        effects: [
          c('privacy-anonymize'),
          risk(-5),
          m('exec', 3),
          fl('privacy_handled'),
          log('Ruth sends you a one-page checklist. It is shorter than you feared.', 'good'),
        ],
      },
      {
        label: "Meridian's coming. They will be fine with it.",
        effects: [
          risk(20),
          fl('privacy_ignored'),
          log('Ruth looks at you for a long second, then writes something down.', 'bad'),
        ],
      },
      {
        label: 'Ask Meridian for written consent.',
        effects: [
          fl('consent_requested'),
          risk(8),
          m('customer', 2),
          log('The request goes out. Legal teams are not known for same-day replies.', 'info'),
        ],
      },
      {
        label: 'Use synthetic data for the demo.',
        effects: [
          c('synthetic-data'),
          risk(-8),
          m('exec', 2),
          fl('synthetic'),
          log('Ruth relaxes by about two percent.', 'good'),
        ],
      },
    ],
  },

  // ---------------------------------------------------------------- Tuesday
  {
    id: 'dana-d2',
    actor: 'dana',
    day: 2,
    free: true,
    text: 'Meridian confirmed for Wednesday. Board pre-read due today at 5. Keep it tight. And the room wants the onboarding story — that is where the renewal risk is.',
    options: [
      {
        label: 'On it.',
        effects: [
          c('board-preread'),
          f('onboarding_is_key'),
          log('A board pre-read card slides onto the wall. It is due at 5pm.', 'story'),
        ],
      },
    ],
  },
  {
    id: 'nadia-d2',
    actor: 'nadia',
    day: 2,
    text: (s) => {
      if (hasCard(s, 'meridian-tuning') && !cardDone(s, 'meridian-tuning')) {
        return "Meridian's renewal call is tomorrow. Please tell me we have something.";
      }
      if (s.flags.nadia_dismissed) {
        return 'I know you are busy. I just need to know whether to tell Meridian to expect anything.';
      }
      if (s.facts.breadth_checked) {
        return 'I know it is not all twelve. But Meridian pays the bills. What can I tell them?';
      }
      return 'Any progress? Meridian is getting nervous, and my renewal call is tomorrow.';
    },
    options: (s) => {
      const opts: OptionDef[] = [
        {
          label: 'We are fixing the root cause, not just Meridian.',
          effects: [
            m('customer', 5),
            m('team', 3),
            fl('nadia_loop'),
            log('Nadia exhales. "Okay. That is a story I can sell."', 'good'),
          ],
        },
        {
          label: 'I am prioritising the demo. Meridian can wait.',
          effects: [
            m('customer', -8),
            risk(5),
            log('Nadia stops taking notes.', 'bad'),
          ],
        },
      ];
      if (hasCard(s, 'onboarding-slice')) {
        opts.push({
          label: 'Come to demo prep. See the onboarding story yourself.',
          effects: [
            m('customer', 6),
            adv('onboarding-slice', 1),
            log('Nadia brings coffee. She even laughs at one of Tom\'s jokes.', 'good'),
          ],
        });
      }
      if (hasCard(s, 'meridian-tuning') && !cardDone(s, 'meridian-tuning')) {
        opts.push({
          label: 'The bespoke tuning is almost done.',
          effects: [
            adv('meridian-tuning', 1),
            m('customer', 4),
            risk(5),
            log('You buy the renewal conversation one more day.', 'info'),
          ],
        });
      }
      opts.push({
        label: 'I need more time.',
        effects: [m('customer', -6), risk(3)],
      });
      return opts;
    },
  },
  {
    id: 'priya-d2',
    actor: 'priya',
    day: 2,
    text: (s) => {
      if (hasCard(s, 'trust-fix') && !cardDone(s, 'trust-fix')) {
        return 'I am blocked. Do I keep fixing the scores, or do I build the demo on the old model?';
      }
      if (cardDone(s, 'trust-fix')) {
        return 'The scores are fixed. The demo can be honest. We have one day to make it land.';
      }
      return 'The demo is going to be held together with tape. What do you want me to protect?';
    },
    options: (s) => {
      const opts: OptionDef[] = [];
      if (hasCard(s, 'trust-fix') && !cardDone(s, 'trust-fix')) {
        opts.push({
          label: 'Fix the scores. We demo the honest version.',
          effects: [
            adv('trust-fix', 2),
            m('team', 6),
            fl('honest_demo'),
            log('Priya turns back to the screen with something like relief.', 'good'),
          ],
        });
        opts.push({
          label: 'Old model. Make the demo flashy.',
          effects: [
            risk(15),
            m('team', -4),
            fl('flashy'),
            log('"Flashy." Priya writes it on a sticky note and sticks it to the monitor.', 'bad'),
          ],
        });
      }
      opts.push({
        label: 'What would you do?',
        effects: [
          c('trust-fix'),
          m('team', 8),
          f('priya_advice'),
          adv('trust-fix', 1),
          log('"Fix the scores. Demo the honest version. I will make it land."', 'story'),
        ],
      });
      opts.push({
        label: 'Both. You are brilliant.',
        effects: [
          m('team', -6),
          risk(8),
          log('Priya laughs, once, without humour.', 'bad'),
        ],
      });
      opts.push({
        label: 'Protect the demo. Whatever it takes.',
        effects: [risk(6), m('team', 2)],
      });
      return opts;
    },
  },
  {
    id: 'tom-d2',
    actor: 'tom',
    day: 2,
    text: (s) => {
      if (s.flags.tom_vision_approved) {
        return 'We are two weeks into a three-week build. It is beautiful. We are not going to make Wednesday.';
      }
      if (s.flags.tom_negotiated) {
        return 'The slice is good. One more block and it sings.';
      }
      if (s.flags.tom_overridden) {
        return 'The button is fixed. It is fine.';
      }
      if (s.flags.tom_deferred) {
        return 'I saw the board. It is fine. I am working on something else.';
      }
      return 'The onboarding story is the only human thing in this demo. Do you want it or not?';
    },
    options: (s) => {
      if (s.flags.tom_vision_approved) {
        return [
          {
            label: 'Cut it to the slice now.',
            effects: [
              rm('onboarding-vision'),
              c('onboarding-slice'),
              m('team', -4),
              fl('tom_cut_late'),
              log('Tom deletes two weeks of work without saying anything. Then he starts on the slice.', 'bad'),
            ],
          },
          {
            label: 'Push the demo to show the vision.',
            effects: [
              risk(15),
              m('exec', 5),
              fl('pushed_demo'),
              log('You move the demo to the edge of the cliff and hope.', 'bad'),
            ],
          },
          {
            label: 'Ship what is done.',
            effects: [
              adv('onboarding-vision', 1),
              fl('half_vision'),
              log('Half a vision is still a vision. It is also half a demo.', 'info'),
            ],
          },
        ];
      }
      if (s.flags.tom_negotiated) {
        return [
          {
            label: 'Take the block. Make it sing.',
            effects: [
              adv('onboarding-slice', 1),
              m('team', 4),
              log('Tom puts on headphones and disappears into the flow.', 'good'),
            ],
          },
          {
            label: 'It is good enough. Protect the rest of the board.',
            effects: [m('team', -2)],
          },
          {
            label: 'Can you also make the AI screen prettier?',
            effects: [m('team', -5), debt(5), log('Tom says yes. Tom is not a machine.', 'bad')],
          },
        ];
      }
      if (s.flags.tom_overridden) {
        return [
          {
            label: 'I am sorry. Show me what you would do with one block.',
            effects: [
              m('team', 5),
              c('onboarding-slice'),
              fl('tom_negotiated'),
              log('Tom hesitates, then uncovers the whiteboard.', 'good'),
            ],
          },
          {
            label: 'Keep it moving.',
            effects: [debt(8), m('team', -3), log('Tom goes back to the button.', 'bad')],
          },
        ];
      }
      return [
        {
          label: 'Find one block for the sample-data moment.',
          effects: [
            m('team', 5),
            c('onboarding-min'),
            fl('tom_negotiated'),
            log('Tom finds a corner of the flow where a small moment can live.', 'good'),
          ],
        },
        {
          label: 'Not this week. I am sorry.',
          effects: [m('team', -5), debt(5)],
        },
      ];
    },
  },
  {
    id: 'iris-d2',
    actor: 'iris',
    day: 2,
    text: "Meridian's usage is down 22% since the flags got noisy. That is not an accuracy problem anymore. That is trust. Their teams stopped opening the alerts.",
    options: [
      {
        label: 'So onboarding is the real story?',
        effects: [
          f('onboarding_churn_driver'),
          fl('onboarding_is_key'),
          m('team', 3),
          log('"The story is that they stopped believing us," Iris says. "That is a product problem."', 'story'),
        ],
      },
      {
        label: 'Can we prove it in the demo?',
        effects: [
          f('onboarding_churn_driver'),
          adv('onboarding-slice', 1),
          m('exec', 3),
          log('Iris builds one chart that makes the room go quiet.', 'good'),
        ],
      },
      {
        label: 'Keep it out of the board pack.',
        effects: [m('exec', 2), risk(5), m('team', -3), log('You bury the one number that mattered.', 'bad')],
      },
      {
        label: 'What would change your mind?',
        effects: [
          f('metric_definition'),
          m('team', 4),
          log('"A store manager using it twice without calling support."', 'good'),
        ],
      },
    ],
  },
  {
    id: 'marcus-d2',
    actor: 'marcus',
    day: 2,
    text: (s) =>
      s.flags.overpromised
        ? 'I told Meridian SSO is coming. They are asking for a date. Can we hold end of quarter?'
        : 'Fine. I will sell what we have. But the demo needs a story.',
    options: (s) => {
      if (s.flags.overpromised) {
        return [
          {
            label: 'Yes. End of quarter.',
            effects: [
              risk(10),
              m('exec', 5),
              log('Another promise lands on Priya\'s desk.', 'bad'),
            ],
          },
          {
            label: 'I need to walk it back.',
            effects: [
              m('exec', -8),
              m('team', 4),
              fl('walked_back'),
              log('Marcus is furious for eight minutes, then relieved.', 'info'),
            ],
          },
          {
            label: 'Show them the roadmap at the demo. No dates.',
            effects: [m('exec', 2), fl('roadmap_story')],
          },
        ];
      }
      return [
        {
          label: 'It has one: trust.',
          effects: [m('exec', 4), fl('trust_story')],
        },
        {
          label: 'We will show the onboarding slice.',
          effects: hasCard(s, 'onboarding-slice')
            ? [m('exec', 4), adv('onboarding-slice', 1)]
            : [m('exec', -2)],
        },
        {
          label: 'Just be honest.',
          effects: [m('exec', 2), m('team', 2)],
        },
      ];
    },
  },
  {
    id: 'ruth-d2',
    actor: 'ruth',
    day: 2,
    text: (s) => {
      if (s.flags.privacy_ignored && !s.flags.privacy_fixed) {
        return 'Legal saw the demo script. We need to anonymise, or we cannot show it. This is not a maybe.';
      }
      if (s.flags.consent_requested && !s.flags.consent_granted) {
        return s.world.consentArrives
          ? "Meridian's legal team replied. They will consent if we do not show store names."
          : "Meridian's legal team is still deciding. We cannot wait. Anonymise, pull the data, or accept the risk.";
      }
      return 'Good. The synthetic data needs a one-line disclaimer. I will send it over.';
    },
    options: (s) => {
      if (s.flags.privacy_ignored && !s.flags.privacy_fixed) {
        return [
          {
            label: 'Do it now. Take the block.',
            effects: [
              c('privacy-anonymize'),
              risk(-8),
              m('exec', -5),
              fl('privacy_fixed'),
              log('The demo data becomes anonymous. It also becomes tomorrow\'s problem.', 'good'),
            ],
          },
          {
            label: 'We will blur the names.',
            effects: [risk(8), fl('half_privacy'), log('Ruth does not consider that anonymisation.', 'bad')],
          },
          {
            label: 'Pull the dataset. We will demo without it.',
            effects: [risk(-10), m('exec', -8), fl('no_data'), log('The demo gets safer and thinner.', 'info')],
          },
        ];
      }
      if (s.flags.consent_requested && !s.flags.consent_granted) {
        if (s.world.consentArrives) {
          return [
            {
              label: 'Great. No store names.',
              effects: [
                f('consent_granted'),
                fl('consent_granted'),
                risk(-10),
                m('customer', 4),
                log('Legal consent arrives with a condition you can live with.', 'good'),
              ],
            },
            {
              label: 'We need the store names for the story.',
              effects: [risk(6), m('exec', 2), log('Ruth says no. You do it anyway.', 'bad')],
            },
          ];
        }
        return [
          {
            label: 'Do not wait. Anonymise it now.',
            effects: [
              c('privacy-anonymize'),
              risk(-5),
              m('exec', -3),
              fl('privacy_fixed'),
              log('Ruth starts the anonymisation herself. The clock is the enemy now.', 'good'),
            ],
          },
          {
            label: 'Pull the dataset. No live data in the demo.',
            effects: [risk(-10), m('exec', -8), fl('no_data'), log('The demo gets safer and thinner.', 'info')],
          },
          {
            label: 'Proceed and hope consent lands in time.',
            effects: [risk(12), log('You put the live data on the demo machine. Ruth sees you do it.', 'bad')],
          },
        ];
      }
      return [
        {
          label: 'Send it over.',
          effects: [risk(-4), m('exec', 2)],
        },
        {
          label: 'Do we really need the disclaimer?',
          effects: [risk(4), log('Ruth forwards the same email, with the relevant line highlighted.', 'bad')],
        },
      ];
    },
  },

  // ---------------------------------------------------------------- Wednesday
  {
    id: 'ruth-d3',
    actor: 'ruth',
    day: 3,
    text: (s) => {
      if (s.flags.consent_requested && !s.flags.consent_granted) {
        return s.world.consentArrives
          ? 'Meridian signed. No store names, but you can show the workflow. I need to know you will actually remove them.'
          : 'Meridian has not signed. We are out of time. Pull the live data or I will.';
      }
      if (s.flags.privacy_ignored && !s.flags.privacy_fixed) {
        return 'The demo is still using live customer data. I need an answer before 4:30.';
      }
      return 'One last check before the room fills up. Is the demo data clean?';
    },
    options: (s) => {
      if (s.flags.consent_requested && !s.flags.consent_granted && s.world.consentArrives) {
        return [
          {
            label: 'Yes. No store names. I will say it on stage.',
            effects: [
              f('consent_granted'),
              fl('consent_granted'),
              risk(-10),
              m('customer', 4),
              log('Ruth exhales. "Then we are fine."', 'good'),
            ],
          },
          {
            label: 'We need the store names for the story.',
            effects: [risk(10), log('Ruth says no. The room will hear about it later.', 'bad')],
          },
        ];
      }
      if (s.flags.consent_requested && !s.flags.consent_granted) {
        return [
          {
            label: 'Pull the live data. We will demo the workflow.',
            effects: [
              risk(-10),
              m('exec', -8),
              fl('no_data'),
              log('The demo gets safer and thinner.', 'info'),
            ],
          },
          {
            label: 'Anonymise it now. Take the block.',
            effects: [
              c('privacy-anonymize'),
              adv('privacy-anonymize', 1),
              risk(-5),
              fl('privacy_fixed'),
              log('Ruth starts the anonymisation. The clock is the enemy now.', 'good'),
            ],
          },
          {
            label: 'Proceed. We are out of options.',
            effects: [risk(12), log('Ruth writes something down and leaves the room.', 'bad')],
          },
        ];
      }
      if (s.flags.privacy_ignored && !s.flags.privacy_fixed) {
        return [
          {
            label: 'Anonymise it now.',
            effects: [
              c('privacy-anonymize'),
              adv('privacy-anonymize', 1),
              risk(-8),
              fl('privacy_fixed'),
              log('Ruth takes the laptop without asking.', 'good'),
            ],
          },
          {
            label: 'It is fine. Meridian is in the room.',
            effects: [risk(8), log('Ruth does not blink.', 'bad')],
          },
        ];
      }
      return [
        {
          label: 'It is clean. Thank you for asking.',
          effects: [risk(-4), m('exec', 2)],
        },
        {
          label: 'Define clean.',
          effects: [risk(2), log('Ruth gives you a definition with four clauses.', 'info')],
        },
      ];
    },
  },
  {
    id: 'dana-d3',
    actor: 'dana',
    day: 3,
    free: true,
    text: (s) =>
      s.risk > 45 || s.flags.privacy_ignored
        ? 'Demo at 4:30. Meridian is here. Also — Customer Success is fielding a false-positive complaint from one of their stores. Handle it before the room fills up.'
        : "Demo at 4:30. Meridian's team is here. Do not wing it.",
    options: [
      {
        label: 'Let us go.',
        effects: [log('The office is unusually quiet.', 'story')],
      },
    ],
  },
  {
    id: 'nadia-d3',
    actor: 'nadia',
    day: 3,
    text: (s) =>
      cardDone(s, 'trust-fix') || cardDone(s, 'onboarding-slice')
        ? "Meridian's VP is in the room. If you mention the false positives, you had better have the fix. Do you?"
        : "Meridian's VP is in the room. Please do not mention the false positives unless you have something to show.",
    options: (s) => {
      const opts: OptionDef[] = [
        {
          label: 'We fixed the scores. We are showing the honest version.',
          effects: cardDone(s, 'trust-fix')
            ? [m('customer', 5), fl('nadia_reassured'), log('Nadia nods and lets go of her coffee cup.', 'good')]
            : [m('customer', -5), log('Nadia\'s face says: we did not fix the scores.', 'bad')],
        },
        {
          label: 'We are leading with onboarding.',
          effects: hasCard(s, 'onboarding-slice')
            ? [m('customer', 4), log('"Good. That is the thing they actually feel."', 'good')]
            : [m('customer', -2)],
        },
        {
          label: 'Trust me.',
          effects: [],
        },
        {
          label: 'Keep them away from the AI slide.',
          effects: [risk(5), m('customer', -3), log('Nadia starts rearranging the seating chart.', 'bad')],
        },
      ];
      return opts;
    },
  },
  {
    id: 'priya-d3',
    actor: 'priya',
    day: 3,
    text: (s) =>
      cardDone(s, 'trust-fix')
        ? 'We are ready. The fallback works. If the live demo breaks, I can switch to the recording.'
        : 'It is going to be interesting.',
    options: (s) => {
      if (cardDone(s, 'trust-fix')) {
        return [
          {
            label: 'Use the live version.',
            effects: [m('exec', 5), risk(3), fl('demo_live'), log('Priya opens the demo build. It loads. Nobody cheers yet.', 'info')],
          },
          {
            label: 'Use the recording if anything wobbles.',
            effects: [risk(-8), m('exec', 2), fl('demo_safe'), log('Priya has the recording ready in a second tab.', 'good')],
          },
        ];
      }
      return [
        {
          label: 'Just get through it.',
          effects: [risk(5), fl('demo_tape')],
        },
        {
          label: 'Show the old model. Make it flashy.',
          effects: [risk(10), m('exec', 3), fl('demo_flashy')],
        },
        {
          label: 'Be honest. Show the plan.',
          effects: [m('customer', 4), m('exec', -4), fl('demo_plan')],
        },
      ];
    },
  },
  {
    id: 'tom-d3',
    actor: 'tom',
    day: 3,
    text: (s) =>
      s.flags.tom_cold
        ? 'It is fine.'
        : s.flags.tom_vision_approved
          ? 'We have something beautiful and half-finished. Do not oversell it.'
          : 'Watch their faces at the sample-data moment. That is the bit that makes it feel like their store.',
    options: [
      {
        label: 'Stay close to the demo. I might need you.',
        effects: [m('team', 4), fl('tom_demo_ready'), log('Tom stands by the wall, bouncing slightly on his heels.', 'good')],
      },
      {
        label: 'Watch the room. Tell me what you see.',
        effects: [f('metric_definition'), m('team', 3), fl('tom_demo_ready')],
      },
    ],
  },
  {
    id: 'iris-d3',
    actor: 'iris',
    day: 3,
    text: (s) =>
      s.facts.onboarding_churn_driver
        ? 'The chart is ready. It says what you think it says. Do you want the honest version or the flattering one?'
        : 'I have five numbers and no story. Pick one.',
    options: [
      {
        label: 'The honest version.',
        effects: [m('customer', 4), m('exec', 2), fl('iris_honest'), log('Iris sends one slide. It is the only one you will need.', 'good')],
      },
      {
        label: 'The flattering one.',
        effects: [m('exec', 4), risk(5), fl('metric_theater'), log('The chart is beautiful. It is also a small lie.', 'bad')],
      },
      {
        label: 'No chart. Tell the story.',
        effects: [m('team', 3), fl('story_demo')],
      },
    ],
  },
  {
    id: 'marcus-d3',
    actor: 'marcus',
    day: 3,
    text: (s) =>
      s.flags.overpromised && !s.flags.walked_back
        ? 'End of quarter. You promised. I am holding you to it in the room.'
        : 'I brought Meridian. Do not make me regret it.',
    options: [
      {
        label: 'We are ready.',
        effects: [m('exec', 3)],
      },
      {
        label: 'Let me do the talking.',
        effects: [m('exec', -2), m('team', 2), fl('pm_talks')],
      },
      {
        label: 'If they ask about SSO, follow my lead.',
        effects: [m('exec', -3), fl('sso_redirect')],
      },
    ],
  },
];

export function getBeatForActor(s: GameState, actor: ActorId): BeatDef | null {
  for (const beat of BEATS) {
    if (beat.actor !== actor) continue;
    if (beat.followUp) continue;
    if (s.usedBeats[beat.id]) continue;
    if (beat.day !== undefined) {
      const days = Array.isArray(beat.day) ? beat.day : [beat.day];
      if (!days.includes(s.day)) continue;
    }
    if (beat.requires && !beat.requires(s)) continue;
    return beat;
  }
  return null;
}

export function getBeatById(id: string): BeatDef | null {
  return BEATS.find((b) => b.id === id) ?? null;
}
