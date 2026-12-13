import type { ActorId, Effect, GameState } from './types';

export type HairStyle =
  'short' | 'curly' | 'bun' | 'ponytail' | 'long' | 'locs' | 'bob' | 'undercut';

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
  /** One-line known context shown in the people menu. */
  focus: string;
  /** The open question this person can answer. */
  openQuestion: string;
  /** The fact that answers it. */
  openFact: string;
  build?: number;
  skirt?: boolean;
  spawn: [number, number];
  home: string;
}

export const PLAYER_PORTRAIT: PortraitLook = {
  name: 'You',
  color: '#2f6b4f',
  skin: '#e2b08a',
  hair: '#8a4a2f',
  hairStyle: 'short',
  outfit: 'blazer',
};

export interface PlayerAvatar {
  id: string;
  label: string;
  look: PortraitLook;
  build?: number;
  skirt?: boolean;
}

/**
 * The player cast is deliberately distinct from the office NPCs: different
 * palettes, hair shapes and outfit combinations, plus the player backpack and
 * name label in the 3D scene.
 */
export const PLAYER_AVATARS: PlayerAvatar[] = [
  {
    id: 'alex',
    label: 'Short',
    look: {
      name: 'Short',
      color: '#2f6b4f',
      skin: '#e2b08a',
      hair: '#8a4a2f',
      hairStyle: 'short',
      outfit: 'blazer',
    },
    build: 1,
  },
  {
    id: 'sam',
    label: 'Ponytail',
    look: {
      name: 'Ponytail',
      color: '#c99a2e',
      skin: '#6b3f2a',
      hair: '#0f0b09',
      hairStyle: 'ponytail',
      outfit: 'hoodie',
    },
    build: 1.02,
  },
  {
    id: 'jordan',
    label: 'Long',
    look: {
      name: 'Long',
      color: '#2e4f7a',
      skin: '#f0c8a0',
      hair: '#d9d2c4',
      hairStyle: 'long',
      outfit: 'blazer',
      glasses: true,
    },
    build: 0.97,
  },
  {
    id: 'riley',
    label: 'Bun',
    look: {
      name: 'Bun',
      color: '#b15d3e',
      skin: '#a76a4a',
      hair: '#2a1a14',
      hairStyle: 'bun',
      outfit: 'shirt',
      beard: true,
    },
    build: 1.06,
  },
  {
    id: 'morgan',
    label: 'Undercut',
    look: {
      name: 'Undercut',
      color: '#a33b3b',
      skin: '#d8a47c',
      hair: '#12100e',
      hairStyle: 'undercut',
      outfit: 'shirt',
    },
    build: 1.0,
  },
  {
    id: 'casey',
    label: 'Curls',
    look: {
      name: 'Curls',
      color: '#6b4d8a',
      skin: '#8a563b',
      hair: '#cfc9c0',
      hairStyle: 'curly',
      outfit: 'hoodie',
    },
    build: 0.98,
    skirt: true,
  },
];

export function getPlayerAvatar(id: string): PlayerAvatar {
  return PLAYER_AVATARS.find((a) => a.id === id) ?? PLAYER_AVATARS[0];
}

/** Standing positions on open floor, clear of chairs, tables and desks. */
export const ACTORS: Record<ActorId, ActorInfo> = {
  nadia: {
    name: 'Nadia',
    role: 'Customer Success Lead',
    short: 'CS',
    greeting: 'Nadia is just off the phone with the flagship. She looks tired.',
    focus: 'Has been on the phone with the flagship front desk team.',
    openQuestion: 'What does the front desk actually need on a busy night?',
    openFact: 'host_story',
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
      'Priya has the waitlist data open and a stack of front desk tickets.',
    focus: 'Knows what the AI predictor and the waitlist fix take.',
    openQuestion: 'What can engineering ship by Wednesday?',
    openFact: 'eng_estimates',
    color: '#6f8cff',
    skin: '#b57d5e',
    hair: '#141018',
    hairStyle: 'long',
    build: 0.94,
    glasses: true,
    outfit: 'blazer',
    spawn: [-1.2, -2.0],
    home: 'Platform desk',
  },
  iris: {
    name: 'Iris',
    role: 'Data Lead',
    short: 'DATA',
    greeting: 'Iris is looking at a chart of no-shows across the group.',
    focus: 'Has no-show and table-turn numbers for all forty locations.',
    openQuestion: 'Is the flagship problem representative of the group?',
    openFact: 'portfolio_data',
    color: '#58c2a9',
    skin: '#a87256',
    hair: '#1c1612',
    hairStyle: 'locs',
    build: 1.0,
    spawn: [1.2, -2.0],
    home: 'Data corner',
  },
  marcus: {
    name: 'Marcus',
    role: 'Sales Lead',
    short: 'SALES',
    greeting:
      'Marcus is in the hallway with his laptop, still buzzing from the buyer.',
    focus: 'Just came back from the buyer.',
    openQuestion: 'Does the buyer need live AI, or will a roadmap do?',
    openFact: 'buyer_real_need',
    color: '#b7d34c',
    skin: '#d2a17c',
    hair: '#1e1a17',
    hairStyle: 'undercut',
    build: 1.12,
    beard: true,
    outfit: 'blazer',
    spawn: [5.0, -2.0],
    home: 'Sales desk',
  },
  ruth: {
    name: 'Ruth',
    role: 'Legal Counsel',
    short: 'LEGAL',
    greeting: 'Ruth has a folder marked DEMO DATA open on the table.',
    focus: 'Has a note about the guest data in the demo.',
    openQuestion: 'What does a safe demo dataset require?',
    openFact: 'legal_safe_path',
    color: '#b08bd9',
    skin: '#d9a982',
    hair: '#c9c3b8',
    hairStyle: 'bob',
    build: 0.95,
    glasses: true,
    skirt: true,
    spawn: [2.6, 5.35],
    home: 'Meeting nook',
  },
  dana: {
    name: 'Dana',
    role: 'CEO',
    short: 'CEO',
    greeting: 'Dana drops a one-page brief on your desk.',
    focus: '',
    openQuestion: '',
    openFact: '',
    color: '#e6d3a3',
    skin: '#a87256',
    hair: '#2a1a14',
    hairStyle: 'bun',
    build: 1.0,
    outfit: 'blazer',
    spawn: [5.5, 5.35],
    home: 'Meeting nook',
  },
};

export const PERSON_ORDER: ActorId[] = [
  'marcus',
  'nadia',
  'priya',
  'iris',
  'ruth',
];

export const FACT_INFO: Record<
  string,
  { title: string; body: string; actor: ActorId; supersedes?: string }
> = {
  buyer_ai: {
    title: 'Sales is selling live AI',
    body: "Marcus has made the live AI wait-time predictor the centrepiece of Wednesday's demo. Sales is telling the room the renewal rides on the wow.",
    actor: 'marcus',
  },
  buyer_real_need: {
    title: 'The buyer may not need live AI',
    body: 'Marcus admitted he never confirmed live AI with Cedar & Salt. The board deck says AI, but the renewal is driven by no-shows and table turns. A roadmap may be enough, if Sales can give a date.',
    actor: 'marcus',
    supersedes: 'buyer_ai',
  },
  roadmap_agreed: {
    title: 'A dated AI roadmap',
    body: 'Marcus and the PM agreed to sell the fix first and a roadmap second, with a date Sales can stand behind.',
    actor: 'marcus',
  },
  buyer_reset: {
    title: 'Sales will reset the buyer',
    body: 'Marcus will reset the buyer’s AI expectation before Wednesday rather than promise a date the team cannot hit.',
    actor: 'marcus',
  },
  buyer_date_pressure: {
    title: 'The buyer wants an AI date',
    body: 'Cedar & Salt want a date before the end of the quarter. Engineering has not committed to one.',
    actor: 'marcus',
  },
  host_pain: {
    title: 'The front desk was drowning',
    body: 'The flagship was double-booking tables and quoting wrong waits. Regulars were walking out.',
    actor: 'nadia',
  },
  host_scale: {
    title: 'A dozen tables a night',
    body: 'About a dozen tables a night at the flagship, worse on weekends. It is not every table. It is every table that gets the wrong quote.',
    actor: 'nadia',
  },
  host_blame: {
    title: 'The front desk was blamed',
    body: 'Nadia says the front desk was doing exactly what the system told them. Treating it as a training problem would miss the point.',
    actor: 'nadia',
  },
  host_story: {
    title: 'The map has to be true',
    body: "A walk-in party of four: the old system quoted forty minutes; with a true map the quote becomes fifteen and the party is seated in twelve. The front desk lead said: 'I don't need a prediction. I need the map to be true.'",
    actor: 'nadia',
  },
  eng_estimates: {
    title: 'What engineering can ship',
    body: 'Waitlist and quote fix: one day. Predictor: two days for a demo model, weeks for reliable. Branded app: not by Wednesday.',
    actor: 'priya',
  },
  data_dependency: {
    title: 'The predictor needs the data',
    body: 'The predictor depends on historical turn-time data. The waitlist fix generates that data. The honest path is fix first, then the predictor.',
    actor: 'priya',
  },
  predictor_effort: {
    title: 'Demo versus reliable',
    body: 'The predictor demo is two days of work. A reliable model would take weeks and the group’s turn-time history. Priya would not promise reliable by Wednesday.',
    actor: 'priya',
  },
  scope_limit: {
    title: 'Not both by Wednesday',
    body: 'Priya says the fix and the predictor demo cannot both ship by Wednesday. The scope has to choose.',
    actor: 'priya',
  },
  portfolio_insight: {
    title: 'The forty-location revenue leak',
    body: 'No-shows and table turns are the group’s revenue leak, not wait-time accuracy.',
    actor: 'iris',
  },
  demo_proof: {
    title: 'What the demo has to prove',
    body: 'Iris: the map updates when a party is seated, the quote stops offering a taken table, and no-shows and table turns move. The AI can come later.',
    actor: 'iris',
  },
  adoption_metric: {
    title: 'The trust test',
    body: 'A front desk lead using the fix twice without calling support. That is the metric that proves trust.',
    actor: 'iris',
  },
  portfolio_data: {
    title: 'The forty-location numbers',
    body: 'Flagship no-shows are 18%; the group is 6%. Table turns are down 11% at the flagship. The AI predictor is not the revenue story; the fix is where the money is.',
    actor: 'iris',
  },
  legal_warning: {
    title: 'Real guest data is not demo data',
    body: 'Real guest reservations and phone numbers are not demo-safe. You cannot show or text them without consent, and consent will not arrive by Wednesday.',
    actor: 'ruth',
  },
  legal_safe_path: {
    title: 'What a safe demo needs',
    body: 'Fake guest names and numbers, fake reservations, a visible sample-data label, and a test phone for any text. Ruth can review it before the demo.',
    actor: 'ruth',
  },
  spike_finding: {
    title: 'The predictor is a demo trick',
    body: 'A convincing predictor takes two days, but it is a demo model. Reliable needs weeks and the group’s turn-time history. On current data it can repeat the bad-wait problem.',
    actor: 'priya',
  },
};

export interface OptionDef {
  label: string | ((s: GameState) => string);
  hint?: string;
  effects: Effect[];
  /** Ask the actor to review and sign off work that is already built. */
  signOff?: boolean;
}

export interface Beat {
  id: string;
  actor: ActorId;
  text: string | ((s: GameState) => string);
  options: OptionDef[];
}

export const BEATS: Partial<Record<ActorId, [Beat, Beat]>> = {
  marcus: [
    {
      id: 'marcus-1',
      actor: 'marcus',
      text: "Cedar & Salt's ops director wants the AI wait-time predictor live in Wednesday's demo. That's the wow, {name}. If they see it, the renewal is ours.",
      options: [
        {
          label: 'What did the buyer actually say?',
          hint: 'Get the ask straight.',
          effects: [
            { t: 'fact', id: 'buyer_ai' },
            {
              t: 'log',
              text: 'Marcus repeats the buyer’s line with confidence: the predictor is the centrepiece.',
              tone: 'story',
            },
          ],
        },
        {
          label:
            'Does the demo need the AI actually working, or is a roadmap enough?',
          hint: 'Test the assumption.',
          effects: [
            {
              t: 'log',
              text: 'Marcus repeats the live-AI line, but this time it sounds like his assumption, not the buyer’s words.',
              tone: 'info',
            },
          ],
        },
        {
          label: 'I will handle the demo story.',
          effects: [
            { t: 'fact', id: 'buyer_ai' },
            {
              t: 'log',
              text: 'Marcus looks relieved and a little worried.',
              tone: 'info',
            },
          ],
        },
      ],
    },
    {
      id: 'marcus-2',
      actor: 'marcus',
      text: 'Before we go further, {name}: I need to be straight with you. The deck says AI, but I never got the ops director to say live. I assumed it because it is the demo they want to see. What they actually talk about is no-shows and table turns. A roadmap might do, but I need a date I can sell.',
      options: [
        {
          label: 'Then we sell the fix and the roadmap.',
          effects: [
            { t: 'fact', id: 'buyer_real_need' },
            { t: 'fact', id: 'roadmap_agreed' },
            {
              t: 'log',
              text: 'Marcus nods. “Fix first, roadmap second. I can work with that.”',
              tone: 'good',
            },
          ],
        },
        {
          label: 'I am not promising a date.',
          effects: [
            { t: 'fact', id: 'buyer_real_need' },
            { t: 'fact', id: 'buyer_reset' },
            {
              t: 'log',
              text: 'Marcus exhales. “Then I need to reset the buyer before Wednesday.”',
              tone: 'info',
            },
          ],
        },
        {
          label: 'What date do they need?',
          effects: [
            { t: 'fact', id: 'buyer_real_need' },
            { t: 'fact', id: 'buyer_date_pressure' },
            {
              t: 'log',
              text: 'Marcus gives you a date that is not realistic.',
              tone: 'bad',
            },
          ],
        },
      ],
    },
  ],
  nadia: [
    {
      id: 'nadia-1',
      actor: 'nadia',
      text: (s) =>
        s.flags.waitlist_fixed
          ? "There you are, {name}. The flagship front desk is on the mend. The new flow is holding, but the double bookings and wrong wait quotes did real damage. They don't care about an AI predictor."
          : "There you are, {name}. The flagship front desk is drowning. Double bookings, wrong wait quotes, regulars walking out. They don't care about an AI predictor.",
      options: [
        {
          label: 'What was the impact of the double-bookings?',
          effects: [
            { t: 'fact', id: 'host_pain' },
            {
              t: 'log',
              text: 'Nadia walks you through the patio double-booking.',
              tone: 'story',
            },
          ],
        },
        {
          label: (s) =>
            s.flags.waitlist_fixed
              ? 'How many tables a night did this hit?'
              : 'How many tables a night?',
          effects: [
            { t: 'fact', id: 'host_pain' },
            { t: 'fact', id: 'host_scale' },
            {
              t: 'log',
              text: 'Nadia starts listing the Friday complaints.',
              tone: 'info',
            },
          ],
        },
        {
          label: (s) =>
            s.flags.waitlist_fixed
              ? 'Was this a training problem?'
              : 'Is this a training problem?',
          effects: [
            { t: 'fact', id: 'host_pain' },
            { t: 'fact', id: 'host_blame' },
            {
              t: 'log',
              text: 'Nadia’s face says this was not a training problem.',
              tone: 'bad',
            },
          ],
        },
      ],
    },
    {
      id: 'nadia-2',
      actor: 'nadia',
      text: (s) =>
        s.flags.waitlist_fixed
          ? "The front desk lead ran the new flow this morning, {name}. A walk-in party of four: the old system quoted forty minutes, the new one quoted fifteen and seated them in twelve. She said, 'I don't need a prediction. I need the map to be true.'"
          : "The front desk lead walked me through the patio again, {name}. With a true map, a walk-in party of four would be quoted fifteen and seated in twelve instead of forty. She said, 'I don't need a prediction. I need the map to be true.'",
      options: [
        {
          label: 'Use the front desk lead’s story in the demo.',
          effects: [
            { t: 'fact', id: 'host_story' },
            { t: 'flag', key: 'host_story_ready' },
            {
              t: 'log',
              text: 'Nadia smiles. “That is what the map should do every night.”',
              tone: 'good',
            },
          ],
        },
        {
          label: 'What about Cedar & Salt’s other restaurants?',
          effects: [
            { t: 'fact', id: 'host_story' },
            { t: 'flag', key: 'ask_portfolio' },
            {
              t: 'log',
              text: 'Nadia does not have the forty-location numbers.',
              tone: 'info',
            },
          ],
        },
        {
          label: (s) =>
            s.flags.waitlist_fixed
              ? 'Will the front desk actually use the new map?'
              : 'Would the front desk actually use a true map?',
          effects: [
            { t: 'fact', id: 'host_story' },
            {
              t: 'log',
              text: '“If the map is true, they will use it. They are not complicated.”',
              tone: 'good',
            },
          ],
        },
      ],
    },
  ],
  priya: [
    {
      id: 'priya-1',
      actor: 'priya',
      text: (s) => {
        const fixed = !!s.flags.waitlist_fixed;
        const predictor = !!s.flags.predictor_built;
        if (fixed && predictor) {
          return 'The waitlist and quote fix is already in, {name}, and the table map now updates when the front desk seats a party. The predictor demo is built too: two days for a demo model, weeks for reliable. Reliable needs the group’s turn-time history. The branded app is out.';
        }
        if (fixed) {
          return 'The waitlist and quote fix is already in, {name}. The table map updates when the front desk seats a party, and the quote logic holds. The AI predictor is two days for a demo model, weeks for reliable. Reliable needs the group’s turn-time history. The branded app is out.';
        }
        if (predictor) {
          return 'The waitlist and quote fix is a day, {name}. The table map does not update when the front desk seats a party; the quote logic is wrong. The predictor demo is built: two days for a demo model, weeks for reliable. Reliable needs the group’s turn-time history. The branded app is out.';
        }
        return 'The waitlist and quote fix is a day, {name}. The table map does not update when the front desk seats a party; the quote logic is wrong. The AI predictor is two days for a demo model, weeks for reliable. Reliable needs the group’s turn-time history. The branded app is out.';
      },
      options: [
        {
          label: 'What can we actually ship by Wednesday?',
          effects: [
            { t: 'fact', id: 'eng_estimates' },
            {
              t: 'log',
              text: 'Priya writes two numbers on the whiteboard: 1 day, 2 days.',
              tone: 'story',
            },
          ],
        },
        {
          label: 'What about the AI?',
          effects: [
            { t: 'fact', id: 'eng_estimates' },
            { t: 'fact', id: 'predictor_effort' },
            {
              t: 'log',
              text: '“Two days for a demo. Weeks for something reliable.”',
              tone: 'info',
            },
          ],
        },
        {
          label: 'Can we do both?',
          effects: [
            { t: 'fact', id: 'eng_estimates' },
            { t: 'fact', id: 'scope_limit' },
            {
              t: 'log',
              text: 'Priya laughs, once. “By Wednesday? No.”',
              tone: 'bad',
            },
          ],
        },
      ],
    },
    {
      id: 'priya-2',
      actor: 'priya',
      text: (s) => {
        const fixed = !!s.flags.waitlist_fixed;
        const predictor = !!s.flags.predictor_built;
        if (fixed && predictor) {
          return 'The predictor depends on the group’s historical turn-time data. The fix is already generating better data. The predictor demo is built, but reliable is weeks away, not Wednesday.';
        }
        if (fixed) {
          return 'The predictor depends on the group’s historical turn-time data. The fix is already generating better data. We can put the predictor on a roadmap slide.';
        }
        if (predictor) {
          return 'The predictor depends on the group’s historical turn-time data. Fixing the waitlist generates better data. The predictor demo is built, but reliable is weeks away, not Wednesday.';
        }
        return 'The predictor depends on the group’s historical turn-time data. Fixing the waitlist generates better data. We can fix the waitlist and put the predictor on a roadmap slide.';
      },
      options: [
        {
          label: (s) =>
            s.flags.waitlist_fixed
              ? 'Then build on the fix.'
              : 'Then fix the waitlist.',
          effects: [
            { t: 'fact', id: 'data_dependency' },
            { t: 'flag', key: 'fix_recommended' },
            {
              t: 'log',
              text: 'Priya turns back to the screen with something like relief.',
              tone: 'good',
            },
          ],
        },
        {
          label: (s) =>
            s.flags.predictor_built
              ? 'Can we dress up the predictor demo?'
              : 'Can we fake the predictor for the demo?',
          effects: [
            { t: 'fact', id: 'data_dependency' },
            { t: 'flag', key: 'demo_trick' },
            {
              t: 'log',
              text: '“We can make it look convincing. It will still be guessing.”',
              tone: 'bad',
            },
          ],
        },
        {
          label: 'What data do we need?',
          effects: [
            { t: 'fact', id: 'data_dependency' },
            {
              t: 'log',
              text: 'Priya lists the turn-time fields the group has not shared.',
              tone: 'info',
            },
          ],
        },
      ],
    },
  ],
  iris: [
    {
      id: 'iris-1',
      actor: 'iris',
      text: (s) =>
        s.flags.portfolio_case
          ? 'No-shows and table turns are the group’s real leak, {name}, not wait-time accuracy. The AI predictor is a nice-to-have. I already pulled the numbers.'
          : 'No-shows and table turns are the group’s real leak, {name}, not wait-time accuracy. The AI predictor is a nice-to-have. I can pull the numbers.',
      options: [
        {
          label: 'Is the flagship representative?',
          effects: [
            { t: 'fact', id: 'portfolio_insight' },
            {
              t: 'log',
              text: 'Iris pulls up the group chart. “Not exactly.”',
              tone: 'story',
            },
          ],
        },
        {
          label: 'What should the demo prove?',
          effects: [
            { t: 'fact', id: 'portfolio_insight' },
            { t: 'fact', id: 'demo_proof' },
            {
              t: 'log',
              text: '“Prove the waitlist and quote fix works: the map updates when a party is seated, the quote stops offering a table that is already taken, and no-shows and table turns move. That is evidence the front desk can act on. The AI can come later. A model that only says how sure it is does not fix a wrong table map.”',
              tone: 'good',
            },
          ],
        },
        {
          label: 'Just give me a number for the room.',
          effects: [
            {
              t: 'log',
              text: 'Iris gives you a number that is technically true and useless. You do not get the insight that would unlock the portfolio slide.',
              tone: 'bad',
            },
          ],
        },
      ],
    },
    {
      id: 'iris-2',
      actor: 'iris',
      text: (s) =>
        s.flags.predictor_built
          ? 'Flagship no-shows are 18%; the group is 6%. Table turns are down 11% at the flagship. The AI predictor is a demo model; the fix is where the money is.'
          : 'Flagship no-shows are 18%; the group is 6%. Table turns are down 11% at the flagship. The AI predictor would be a slide; the fix is where the money is.',
      options: [
        {
          label: (s) =>
            s.flags.portfolio_case
              ? 'Put the forty-location slide in the demo.'
              : 'Use the forty-location numbers in the demo.',
          effects: [
            { t: 'fact', id: 'portfolio_data' },
            {
              t: 'log',
              text: 'Iris points at the group slide. It is the only one you will need.',
              tone: 'good',
            },
          ],
        },
        {
          label: 'Keep the forty-location numbers out of the demo.',
          effects: [
            { t: 'fact', id: 'portfolio_data' },
            { t: 'flag', key: 'portfolio_suppressed' },
            {
              t: 'log',
              text: 'Iris closes the chart without saying anything.',
              tone: 'bad',
            },
          ],
        },
        {
          label: 'What would prove the front desk trusts the fix?',
          effects: [
            { t: 'fact', id: 'portfolio_data' },
            { t: 'fact', id: 'adoption_metric' },
            {
              t: 'log',
              text: '“A front desk lead using it twice without calling support.”',
              tone: 'good',
            },
          ],
        },
      ],
    },
  ],
  ruth: [
    {
      id: 'ruth-1',
      actor: 'ruth',
      text: (s) => {
        const late = s.day >= 3;
        if (s.flags.legal_ignored) {
          return '{name}, you told me you would use the real guest data. I will not sign off a synthetic set after that. Keep the real data out of the room, or pull the guest story.';
        }
        if (s.flags.legal_review) {
          return '{name}, the synthetic demo set is built, reviewed and signed off. Keep the sample-data label visible and use the test phone for any text. Real guest data stays out of the room. That is the safe path.';
        }
        if (s.flags.demo_data_safe) {
          return late
            ? '{name}, the synthetic demo set is built. Sign it off with me now, before 2:30. Keep the sample-data label visible and use the test phone for any text. Real guest data stays out of the room.'
            : '{name}, the synthetic demo set is built. Ask me to review and sign it off before the demo. Keep the sample-data label visible and use the test phone for any text. Real guest data stays out of the room.';
        }
        return late
          ? '{name}, the demo is today and the dataset still includes real guest reservations and phone numbers. There is no time to build a synthetic set before 2:30. Pull the guest story, and demo the front desk workflow without guest data.'
          : "{name}, the demo dataset includes real guest reservations and phone numbers from the flagship. We can't show or text them without consent, and consent won't arrive by Wednesday. I can sign off a synthetic set any time before the demo, but the team has to build it by Tuesday night. Bring me that, or pull the guest story.";
      },
      options: [
        {
          label: (s) =>
            s.flags.legal_review
              ? 'The synthetic set is signed off.'
              : s.flags.demo_data_safe
                ? s.flags.legal_ignored
                  ? 'Ask Ruth to reconsider the synthetic set.'
                  : 'Ask Ruth to review and sign off the synthetic set.'
                : s.day >= 3
                  ? 'Pull the guest story.'
                  : 'What does safe look like?',
          signOff: true,
          effects: [
            { t: 'fact', id: 'legal_warning' },
            { t: 'fact', id: 'legal_safe_path' },
            {
              t: 'log',
              text: 'Ruth opens the folder and starts with the sample-data label.',
              tone: 'story',
            },
          ],
        },
        {
          label: 'Can we anonymise it?',
          effects: [
            { t: 'fact', id: 'legal_warning' },
            {
              t: 'log',
              text: '“Anonymisation still needs the group’s sign-off. Use the synthetic set instead. Ask me what safe looks like.”',
              tone: 'info',
            },
          ],
        },
        {
          label: (s) =>
            s.flags.demo_data_safe
              ? 'We will still use the real data.'
              : 'We will use it anyway.',
          effects: [
            { t: 'fact', id: 'legal_warning' },
            { t: 'flag', key: 'legal_ignored' },
            {
              t: 'log',
              text: 'Ruth looks at you for a long second, then writes something down.',
              tone: 'bad',
            },
          ],
        },
      ],
    },
    {
      id: 'ruth-2',
      actor: 'ruth',
      text: (s) => {
        const late = s.day >= 3;
        if (s.flags.legal_ignored) {
          return 'Consent will not arrive. You told me you would use the real guest data. I will not sign off the synthetic set after that. Keep it out of the room, or pull the guest story.';
        }
        if (s.flags.legal_review) {
          return 'Consent will not arrive. The synthetic set is built, reviewed and signed off. Keep the sample-data label visible and use the test phone. If you pull the guest story, we can still demo the front desk workflow.';
        }
        if (s.flags.demo_data_safe) {
          return late
            ? 'Consent will not arrive. The synthetic set is built. Sign it off with me now, before 2:30. Keep the sample-data label visible and use the test phone. If you pull the guest story, we can still demo the front desk workflow.'
            : 'Consent will not arrive. The synthetic set is built. Ask me to review and sign it off before the demo. Keep the sample-data label visible and use the test phone. If you pull the guest story, we can still demo the front desk workflow.';
        }
        return late
          ? 'Consent will not arrive. There is no time to build a synthetic set before the demo. If you pull the guest story, we can still demo the front desk workflow.'
          : 'Consent will not arrive. Build the synthetic set by Tuesday night, then bring it to me before the demo and I can sign it off. If you show a text, use a test phone we control. If you pull the guest story, we can still demo the front desk workflow.';
      },
      options: [
        {
          label: (s) =>
            s.flags.legal_review
              ? 'The synthetic set is signed off.'
              : s.flags.demo_data_safe
                ? s.flags.legal_ignored
                  ? 'Ask Ruth to reconsider the synthetic set.'
                  : 'Ask Ruth to review and sign off the synthetic set.'
                : s.day >= 3
                  ? 'Pull the guest story.'
                  : 'We will build the synthetic set.',
          signOff: true,
          effects: [
            { t: 'fact', id: 'legal_safe_path' },
            {
              t: 'log',
              text: 'Ruth nods. “Then we can do this.”',
              tone: 'good',
            },
          ],
        },
        {
          label: 'Can we show real names without phone numbers?',
          effects: [
            { t: 'fact', id: 'legal_safe_path' },
            { t: 'log', text: '“No.” Ruth does not elaborate.', tone: 'bad' },
          ],
        },
        {
          label: 'What if we pull the guest story?',
          effects: [
            { t: 'fact', id: 'legal_safe_path' },
            { t: 'flag', key: 'no_guest_story' },
            {
              t: 'log',
              text: 'Ruth relaxes by about two percent.',
              tone: 'info',
            },
          ],
        },
      ],
    },
  ],
};

/** The character's spoken answer to each option, in the same order. */
export const BEAT_RESPONSES: Record<
  string,
  Array<string | ((s: GameState) => string)>
> = {
  'marcus-1': [
    "The ops director said the predictor is the centrepiece, {name}. 'Show the room the AI catching a wait time before it happens.' That is the line I am carrying.",
    'They said AI. Actually working in the demo is my read. I have not got it in writing, so treat it as my assumption, not their words.',
    'Good. Keep it live. If you are taking the story, make the room feel the AI working.',
  ],
  'marcus-2': [
    'Fix first, roadmap second. I can sell that. The buyer wants to see the numbers move, not a model demo.',
    'Then I need to reset the buyer before Wednesday. I can do it, but I need to know what we can actually stand behind.',
    'They want a date before the end of the quarter. I would not promise it unless engineering can actually hit it.',
  ],
  'nadia-1': [
    'The patio was double-booked. We quoted forty minutes for a table that was ready in ten. Two regulars walked out. The front desk took the blame for a system that lied to them.',
    (s) =>
      s.flags.waitlist_fixed
        ? 'A dozen a night before the fix, maybe more on weekends. It was not every table. It was every table that got the wrong quote.'
        : 'A dozen a night at the flagship, maybe more on weekends. It is not every table. It is every table that gets the wrong quote.',
    (s) =>
      s.flags.waitlist_fixed
        ? 'No. The front desk was doing exactly what the system told them. The system was wrong.'
        : 'No. The front desk is doing exactly what the system tells them. The system is wrong.',
  ],
  'nadia-2': [
    "The front desk lead said it best: 'I do not need a prediction. I need the map to be true.' Put her in the room and the ops director will recognise it.",
    'I only have the flagship. Iris has the group numbers. If the fix only works here, the renewal is still a flagship story.',
    'If the map is true, they will use it. They are not complicated. They just do not trust a screen that argues with the room.',
  ],
  'priya-1': [
    (s) => {
      const fixed = !!s.flags.waitlist_fixed;
      const predictor = !!s.flags.predictor_built;
      if (fixed && predictor) {
        return 'Both are in. The fix is shipped and the predictor demo is built. The fix is the reliable part; the predictor still guesses.';
      }
      if (fixed) {
        return 'The fix is in. That leaves the predictor: two days for a demo model, weeks for reliable. The branded app is out.';
      }
      if (predictor) {
        return 'The predictor demo is built. The waitlist and quote fix is still a day, and the table map still needs it. The branded app is out.';
      }
      return 'One day for the waitlist and quote fix. Two days for a demo-quality predictor. Weeks before I would trust it on a Friday night. The branded app is out.';
    },
    (s) =>
      s.flags.predictor_built
        ? 'It is built. Two days for a demo model. Weeks before I would trust it on a Friday night.'
        : 'Two days for something that looks convincing. It will guess. I can make it guess confidently, but I cannot make it right.',
    (s) => {
      const fixed = !!s.flags.waitlist_fixed;
      const predictor = !!s.flags.predictor_built;
      if (fixed && predictor) {
        return 'You already have both. The question is whether either is reliable, and only the fix is.';
      }
      if (fixed) {
        return 'The fix is done. The predictor is two days for a demo, weeks for reliable. You could start it.';
      }
      if (predictor) {
        return 'The predictor is built. The fix is a day. You could still do it.';
      }
      return 'By Wednesday? No. We can fix the waitlist or build the predictor demo. Not both, not well.';
    },
  ],
  'priya-2': [
    (s) => {
      const fixed = !!s.flags.waitlist_fixed;
      const predictor = !!s.flags.predictor_built;
      if (fixed && predictor) {
        return 'Good. The fix is already generating real table-turn data. The predictor demo is built, but it still needs that data to become reliable.';
      }
      if (fixed) {
        return 'Good. The fix is already generating real table-turn data. That is what the predictor needs later. We keep the foundation first.';
      }
      if (predictor) {
        return 'Good. Fixing the waitlist generates the table-turn data the predictor needs. The demo model is built, but it is still guessing without that data.';
      }
      return 'Good. The fix generates real table-turn data. That is what the predictor needs later. We fix the foundation first, then the AI has something to learn from.';
    },
    (s) =>
      s.flags.predictor_built
        ? 'It is already convincing. It is still guessing, and on synthetic data it guesses worse. If the ops director asks a hard question, we will not have an answer.'
        : 'We can make it look convincing. It will still be guessing, and on synthetic data it guesses worse. If the ops director asks a hard question, we will not have an answer.',
    'Historical turn times, party sizes, no-show records. The group has some of it, not all. We would need their data team in the room after the demo.',
  ],
  'iris-1': [
    'No. The flagship is the loudest location, not the average one. The group no-show rate is much lower. The fix still matters, but the story has to be honest about the difference.',
    'Prove the waitlist and quote fix works: the map updates when a party is seated, the quote stops offering a table that is already taken, and no-shows and table turns move. That is evidence the front desk can act on. The AI can come later. A model that only says how sure it is does not fix a wrong table map.',
    (s) =>
      s.flags.portfolio_case
        ? 'I already pulled the group numbers. They are in the case. Use them, and do not invent a new one for the room.'
        : 'I can give you a number. It will be technically true and completely useless. If you want a number that changes a decision, give me a question.',
  ],
  'iris-2': [
    'It turns this into a forty-location problem, not a flagship one. It also makes the flagship look like the outlier. The ops director will ask why.',
    'Then the renewal case is one flagship. The ops director will ask about the other thirty-nine locations, and you will not have an answer.',
    'A front desk using it twice without calling support. That is the only metric that proves trust.',
  ],
  'ruth-1': [
    (s) => {
      if (s.flags.legal_ignored) {
        return 'No. You told me you would use the real guest data. I will not sign off a synthetic set after that.';
      }
      if (s.flags.legal_review) {
        return 'The synthetic set is built, reviewed and signed off. Keep the sample-data label visible and the test phone in the demo. Real guest data stays out.';
      }
      if (s.flags.demo_data_safe) {
        return s.day >= 3
          ? 'The synthetic set is built. Keep the sample-data label visible and the test phone in the demo. Sign it off with me now, before 2:30. If you pull the guest story, we can still demo the front desk workflow.'
          : 'The synthetic set is built. Keep the sample-data label visible and the test phone in the demo. I can sign it off before the demo.';
      }
      if (s.day >= 3) {
        return 'Fake names, fake numbers, fake reservations, a visible sample-data label, and a test phone. But there is no time to build a synthetic set before 2:30. Pull the guest story.';
      }
      return 'Fake names, fake numbers, fake reservations, a visible sample-data label, and a test phone for any text. Build it by Tuesday night, then bring it to me before the demo and I can sign it off.';
    },
    (s) =>
      s.day >= 3 && !s.flags.demo_data_safe
        ? "Anonymisation still needs the group's sign-off, and there is no time before the demo. Pull the guest story."
        : "Anonymisation still needs the group's sign-off, and we will not have it by Wednesday. Use the synthetic set instead.",
    (s) =>
      s.flags.demo_data_safe
        ? 'Then I will have to flag it. You built the safe set and chose to override it. The demo cannot use real guest data.'
        : 'Then I will have to flag it. The demo cannot use real guest data. That is not a negotiation.',
  ],
  'ruth-2': [
    (s) => {
      if (s.flags.legal_ignored) {
        return 'No. You told me you would use the real guest data. I will not sign off the synthetic set after that.';
      }
      if (s.flags.legal_review) {
        return 'Good. It is reviewed and signed off. Keep the sample-data label visible and use the test phone. Then we can do this.';
      }
      if (s.flags.demo_data_safe) {
        return s.day >= 3
          ? 'Good. Keep the sample-data label visible and use the test phone. Sign it off with me now, before 2:30. Then we can do this.'
          : 'Good. Keep the sample-data label visible and use the test phone. I can sign it off before the demo. Then we can do this.';
      }
      if (s.day >= 3) {
        return 'Then we demo the front desk workflow without guest data. It is safer and thinner. I can live with it.';
      }
      return 'Good. Keep the sample-data label visible and use the test phone. I can sign it off before the demo. Then we can do this.';
    },
    'No. Names are enough to identify a guest. Use the synthetic set.',
    'Then we demo the front desk workflow without guest data. It is safer and thinner. I can live with it.',
  ],
};

export const COMPANY_INFO = {
  name: 'Northlight',
  descriptor: 'Hospitality software for restaurant groups',
  product:
    'Reservations, waitlists, table maps and guest messaging — the front-of-house platform a restaurant group runs its floor on.',
  props: [
    {
      title: 'Fewer no-shows',
      body: 'Reminders and a waitlist that keep tables full without overbooking.',
    },
    {
      title: 'Honest wait quotes',
      body: 'The front desk can tell a guest the truth about when a table will be ready.',
    },
    {
      title: 'One view across every location',
      body: 'Operators see the room, the turn times and the no-shows across the group.',
    },
  ],
} as const;

export const DANA_BRIEF =
  '{name}, Cedar & Salt is a forty-location restaurant group. They are our biggest renewal this quarter — if they leave, we lose the quarter. They are in on Wednesday at 2:30 to see a demo, and their ops director will be in the room.\n\n' +
  'I am not asking for a finished product. I am asking for a demo that earns the pilot and keeps this account. They are not here to see a feature list. They want to know we understand their floor.\n\n' +
  'Sales is selling the AI predictor. The front desk says the map is wrong. I do not know which is true. Find out what is actually happening, choose the one thing we can change, and bring me something the room will believe.\n\n' +
  'After this, book two conversations at your desk. The whole team is in today, so anyone can get a slot. Only the people on your calendar will make time for you today.';

/** The opening brief stays in the notebook for the whole attempt. */
export const NOTEBOOK_CEO_SUMMARY =
  'Cedar & Salt is our biggest renewal this quarter. They are in on Wednesday at 2:30 for a demo, and their ops director will be in the room. Sales is selling the AI predictor; the front desk says the map is wrong. Find out what is actually happening, choose the one thing we can change, and bring Dana something the room will believe.';

export const TUESDAY_BRIEF =
  'Tuesday. Two conversations left. Ruth flagged the demo data: real guest names and phone numbers cannot be shown or texted. The group’s legal team will not approve by Wednesday. The flagship’s Friday night is still the proof point.';

export const WEDNESDAY_BRIEF =
  'Wednesday. Demo day. One conversation left before the room fills.';

export interface WorkUnknownDef {
  /** The fact that answers the question. */
  fact: string;
  /** The person who can answer it. */
  actor: ActorId;
  /** The same question is shown on the board and on that person's calendar card. */
  question: string;
  /** Shown once the fact is known. */
  known: string;
  /** Other facts that also answer it (for example, doing the spike). */
  alsoResolvedBy?: string[];
  /** What leaving it open costs if this card is committed. */
  consequence?: (s: GameState) => string;
}

export interface WorkOptionDef {
  id: string;
  title: string;
  summary: string;
  /** Total effort in days. Half-day tasks are 0.5; multi-day tasks are > 1. */
  days: number;
  /**
   * Days the team must reserve before Priya has estimated the work. When set,
   * the task also takes this long to finish until the estimate is known.
   */
  unestimatedDays?: number;
  effort: (s: GameState) => string;
  risk: (s: GameState) => string;
  unknown?: WorkUnknownDef;
  available: (s: GameState) => boolean;
  lockedReason?: (s: GameState) => string;
  resolve: (s: GameState) => {
    title: string;
    result: string;
    effects: Effect[];
    progress?: { id: string; amount: number };
  };
}

const flag = (
  key: string,
  value: boolean | number | string = true,
): Effect => ({
  t: 'flag',
  key,
  value,
});
const log = (text: string, tone: Effect['tone'] = 'info'): Effect => ({
  t: 'log',
  text,
  tone,
});

export const WORK_OPTIONS: WorkOptionDef[] = [
  {
    id: 'predictor-spike',
    title: 'Spike the AI wait-time predictor',
    summary:
      'Find out what the predictor would actually take and what data it needs.',
    days: 1,
    effort: () => '1 day',
    risk: () =>
      'No demo progress; reveals the real effort and data dependency.',
    unknown: {
      fact: 'data_dependency',
      actor: 'priya',
      question: 'What data does the predictor need?',
      known: 'It needs the group’s historical turn-time data.',
      alsoResolvedBy: ['spike_finding'],
      consequence: () => 'The work itself will also answer this.',
    },
    available: (s) => !s.flags.predictor_spiked && !s.flags.predictor_built,
    resolve: () => ({
      title: 'Predictor feasibility spike',
      result:
        'A convincing predictor demo takes two days. Reliable predictions need weeks and the group’s historical turn-time data. On current data it can repeat the bad-wait problem.',
      effects: [
        { t: 'fact', id: 'spike_finding' },
        flag('predictor_spiked'),
        log(
          'The spike reveals that the predictor is a demo trick without better data.',
          'story',
        ),
      ],
    }),
  },
  {
    id: 'waitlist-fix',
    title: 'Fix the waitlist and quote logic',
    summary: 'Make table state and wait quotes reliable on a busy night.',
    days: 1,
    unestimatedDays: 2,
    effort: (s) =>
      s.facts.eng_estimates
        ? '1 day'
        : '1–2 days · reserves 2 until Priya estimates',
    risk: () =>
      'One flagship, not forty locations. The demo still needs safe data.',
    unknown: {
      fact: 'eng_estimates',
      actor: 'priya',
      question: 'How long will the waitlist fix take?',
      known: 'Priya has estimated it at one day.',
    },
    available: (s) => !s.flags.waitlist_fixed,
    resolve: (s) => {
      const needed = s.facts.eng_estimates ? 1 : 2;
      const next = (s.workProgress['waitlist-fix'] ?? 0) + 1;
      const done = next >= needed;
      return {
        title: done ? 'Waitlist and quote fix' : 'Waitlist fix under way',
        result: done
          ? 'The waitlist respects table state and party size, so it stops quoting a table that is already seated. Front desk staff can mark a table seated or ready. It is not beautiful, but it works on the flagship’s data.'
          : 'Without Priya’s estimate, the team planned for two days. The first day is gone and the fix is not finished. Priya can narrow the remaining work before the next commitment.',
        effects: done
          ? [
              flag('waitlist_fixed'),
              log('The waitlist fix is shipped.', 'good'),
            ]
          : [
              log(
                'The waitlist fix is half-built. Priya has not estimated the remaining work.',
                'info',
              ),
            ],
        progress: { id: 'waitlist-fix', amount: 1 },
      };
    },
  },
  {
    id: 'predictor-build',
    title: 'Build the AI predictor demo',
    summary: 'A one-day demo model, not a reliable product.',
    days: 1,
    unestimatedDays: 2,
    effort: (s) =>
      s.facts.eng_estimates
        ? '1 day demo-quality; weeks reliable'
        : '1–2 days · reserves 2 until Priya estimates',
    risk: () =>
      'Uses the day you could spend on the portfolio slide or dataset.',
    unknown: {
      fact: 'data_dependency',
      actor: 'priya',
      question: 'What data does the predictor need?',
      known:
        'It needs historical turn-time data; the waitlist fix generates it.',
      alsoResolvedBy: ['spike_finding'],
      consequence: () =>
        'The demo will be convincing, but you will not know what makes it reliable.',
    },
    available: (s) => !s.flags.predictor_built,
    resolve: (s) => {
      const next = (s.workProgress['predictor-build'] ?? 0) + 1;
      const needed = s.facts.eng_estimates ? 1 : 2;
      const done = next >= needed;
      return {
        title: done ? 'AI predictor demo ready' : 'AI predictor demo started',
        result: done
          ? 'The predictor demo is ready. It looks impressive, but it is a demo model: it guesses. If the ops director asks why a table is quoted forty minutes when it is ready in ten, you will not have a good answer.'
          : 'The predictor is half-built. It will look convincing, but it is still a demo model. One more day finishes it.',
        effects: [
          ...(done
            ? [
                flag('predictor_built'),
                log('The predictor demo is ready.', 'good'),
              ]
            : [log('The predictor demo is half-built.', 'info')]),
        ],
        progress: { id: 'predictor-build', amount: 1 },
      };
    },
  },
  {
    id: 'demo-data',
    title: 'Build a safe synthetic demo dataset',
    summary: 'Prepare a demo dataset Ruth can sign off before the demo.',
    days: 0.5,
    effort: () => 'Half a day',
    risk: () => 'Legal-safe; doesn’t fix the product.',
    unknown: {
      fact: 'legal_safe_path',
      actor: 'ruth',
      question: 'What does a safe demo dataset require?',
      known:
        'Fake guests and numbers, a visible sample-data label, and a test phone. Ruth can review it.',
      consequence: () => 'Ruth has not reviewed the data.',
    },
    available: (s) => !s.flags.demo_data_safe,
    resolve: (s) => ({
      title: 'Synthetic demo dataset',
      result: s.flags.legal_ignored
        ? 'The demo runs on synthetic reservations: fake names, fake phone numbers, a visible sample-data label, and a test phone for any text. Ruth will not sign it off after you chose the real data.'
        : 'The demo runs on synthetic reservations: fake names, fake phone numbers, a visible sample-data label, and a test phone for any text. Ruth can sign it off before the demo.',
      effects: [
        flag('demo_data_safe'),
        log(
          s.flags.legal_ignored
            ? 'The synthetic demo dataset is ready, but Ruth will not sign it off.'
            : 'The synthetic demo dataset is ready. Ruth can sign it off before the demo.',
          'good',
        ),
      ],
    }),
  },
  {
    id: 'portfolio-case',
    title: 'Build a forty-location no-show and table-turn slide',
    days: 0.5,
    summary:
      'Iris pulls no-show and table-turn numbers for all forty Cedar & Salt locations and puts them on one renewal slide. It is the evidence that turns a flagship pilot into a forty-location renewal conversation.',
    effort: () => 'Half a day',
    risk: () =>
      'No product change. It changes the size of the renewal conversation, not the product.',
    unknown: {
      fact: 'portfolio_data',
      actor: 'iris',
      question: 'Can Iris get the numbers for all forty locations?',
      known: 'Iris has the group numbers; build the slide.',
      consequence: () =>
        'The slide may stay a flagship story, not a forty-location case.',
    },
    available: (s) => !!s.facts.portfolio_insight && !s.flags.portfolio_case,
    lockedReason: () => 'Talk to Iris first to unlock this work.',
    resolve: (s) => ({
      title: 'Forty-location no-show and table-turn slide',
      result: s.facts.portfolio_data
        ? 'Iris sends one slide: flagship no-shows are 18%, the group is 6%, and table turns are down 11% at the flagship. It frames the renewal as a forty-location revenue problem, not a flagship one.'
        : 'Iris sends a slide with the flagship story, but not the numbers for all forty locations. It is a strong single-location case, not the renewal case.',
      effects: [
        flag('portfolio_case'),
        log(
          s.facts.portfolio_data
            ? 'The forty-location no-show and table-turn slide is ready.'
            : 'The portfolio slide is ready, but it is a flagship story without the group numbers.',
          s.facts.portfolio_data ? 'good' : 'info',
        ),
      ],
    }),
  },
];

export interface FramingDef {
  id: string;
  title: string;
  label: string;
  tradeoff: string;
}

export const DEMO_FRAMINGS: FramingDef[] = [
  {
    id: 'host-first',
    title: 'Open with the front desk fix',
    label: 'Front desk first',
    tradeoff: 'Proves the product works. Risks the buyer’s AI wow.',
  },
  {
    id: 'vision-first',
    title: 'Open with the AI vision',
    label: 'Vision-first',
    tradeoff:
      'Pleases the buyer. Risks looking like slideware if the fix is not shown.',
  },
  {
    id: 'problem-first',
    title: 'Open with Friday night',
    label: 'Problem-first',
    tradeoff:
      'Honest and human. Risks making the room uncomfortable before the fix.',
  },
];
