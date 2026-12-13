export const HEADLINES: Record<string, string> = {
  'The Synthesizer': 'You held the whole system and shipped the honest story.',
  'The Closer':
    'You fixed the thing that mattered, then stayed for the follow-through.',
  'The Operator': 'You shipped something real. The room noticed.',
  'The Visionary':
    'You built the wow. The front desk still had the old problem.',
  'The Firefighter': 'You saved the demo. The next fire is already lit.',
  'The Gambler': 'You told a great story on data you should not have shown.',
  'The Ghost':
    'You protected the team from the week. The week happened anyway.',
  'The Survivor': 'You made it to the end. Mostly.',
};

export const DEMO_TEXT = {
  ignored:
    'Ruth stands up halfway through the demo. The screen is showing a real guest name and phone number. The room goes cold. The ops director thanks you for your time; Legal is now the renewal conversation.',
  nothing:
    'You show slides. The front desk lead at the back leaves before the end. The ops director is polite. The renewal is in trouble, and everyone in the room knows it.',
  predictor:
    'The predictor demo lands. The room leans in. Then the front desk lead asks whether the table map is true. You do not have a good answer. Sales is happy; the front desk is not. The ops director wants a pilot, not a signature.',
  unsafe:
    'The front desk workflow lands. The room believes the fix. Then Ruth asks what data is on the screen. The demo is impressive and unsafe. The ops director agrees to a pilot, but Legal has to be in the room next time.',
  problem:
    'You open with the patio double-booking. The room winces. Then the front desk seats a walk-in in twelve minutes and the quote is honest. The ops director believes the fix. The AI roadmap is a next-quarter bet, not a promise. They agree to a two-week flagship pilot. The renewal is still open, but the room is with you.',
  vision:
    'You open with the AI roadmap. The buyer leans forward. Then you show the front desk fix as the foundation. The room believes the fix, but the AI is clearly a slide. The ops director asks for a date; you do not have one. They agree to a pilot and a data working session.',
  host: 'You open with the front desk workflow. A walk-in party is seated in twelve minutes. The room believes it. Then the AI roadmap goes up as the next step. The ops director asks whether the AI will be live; Sales is exposed. They agree to a pilot, not a signed renewal.',
  pulled:
    'You pull the guest story. The front desk workflow lands without guest data; the room believes the fix, but the case is thinner. Legal is satisfied, and the renewal is still a pilot conversation.',
} as const;

export const RETRO = {
  fixedWithStory:
    'The waitlist fix plus Nadia’s front desk story gave the room something real to believe.',
  fixed:
    'The waitlist fix was real, but you never got the front desk’s own story into the room.',
  legalSafe:
    'Ruth’s synthetic dataset kept the demo safe without weakening the front desk story.',
  legalUnsafe:
    'The demo data was never fully cleared. That is now a legal conversation, not a demo detail.',
  legalPulled:
    'You pulled the guest story. No guest data was shown, but the demo lost its human proof point.',
  legalClean:
    'The synthetic set was built to Ruth’s requirements but never signed off.',
  noBuyerNeed:
    'You never renegotiated the buyer’s AI expectation with Marcus. Sales carried that alone.',
  noPortfolio:
    'You never used Iris’s forty-location numbers. The renewal case is one flagship, not forty locations.',
  noPredictor:
    'You never tested the predictor. The roadmap is a guess, not an estimate.',
  noFix:
    'The front desk still has the old table map. The Friday-night problem is still there.',
} as const;

export const LESSONS = {
  fixed: 'The unglamorous fix can be the demo.',
  hostStory: 'The customer’s own words beat a feature list.',
  legalSafe: 'A safe demo is a design constraint, not a legal afterthought.',
  noBuyerNeed: 'A stated request is not the same as the renewal driver.',
  noPortfolio: 'One loud location is not the whole portfolio.',
  predictor: 'A demo-quality model is not a reliable product.',
} as const;

export const NEXT_STEPS = {
  pilot:
    'Run the two-week flagship pilot and measure no-shows and table turns.',
  legalSafe: 'Keep the synthetic-data label and Ruth in the demo loop.',
  legalUnsafe:
    'Close the legal loop before any real guest data is shown again.',
  buyer:
    'Give Sales a realistic AI date contingent on the group’s turn-time data.',
  noBuyer: 'Reset the buyer’s AI expectation with Marcus before the next room.',
  portfolio:
    'Use Iris’s forty-location no-show numbers to turn the pilot into a renewal conversation.',
  noPortfolio:
    'Ask Iris for the forty-location numbers; the flagship alone will not carry forty locations.',
} as const;
