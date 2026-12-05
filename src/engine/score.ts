import type { GameState, Outcome } from './types';

function clampGrade(score: number): Outcome['grade'] {
  if (score >= 150) return 'S';
  if (score >= 115) return 'A';
  if (score >= 95) return 'B';
  if (score >= 70) return 'C';
  return 'D';
}

export function computeOutcome(s: GameState, framing: string): Outcome {
  const fixed = !!s.flags.waitlist_fixed;
  const predictor = !!s.flags.predictor_built;
  const spiked = !!s.flags.predictor_spiked;
  const safeData = !!s.flags.demo_data_safe;
  const legalReview = !!s.flags.legal_review;
  const legalSafe = safeData && legalReview;
  const legalIgnored = !!s.flags.legal_ignored;
  const portfolio = !!s.flags.portfolio_case;
  const buyerRealNeed = !!s.facts.buyer_real_need;
  const hostStory = !!s.facts.host_story;
  const engEstimates = !!s.facts.eng_estimates;

  let score = 50;
  if (fixed) score += 36;
  if (hostStory) score += 10;
  if (portfolio) score += 12;
  if (buyerRealNeed) score += 8;
  if (legalSafe) score += 12;
  if (predictor) score += 16;
  if (spiked && !predictor) score += 4;
  if (engEstimates) score += 2;
  if (legalIgnored) score -= 22;
  if (!legalSafe) score -= 18;
  if (!fixed && !predictor) score -= 22;
  if (!buyerRealNeed) score -= 4;
  if (!portfolio) score -= 4;

  if (framing === 'host-first') {
    score += fixed ? 8 : -6;
    score += hostStory ? 4 : 0;
    score -= predictor ? 0 : 2;
  } else if (framing === 'vision-first') {
    score += predictor ? 10 : -6;
    score += buyerRealNeed ? 4 : 0;
    score -= fixed ? 0 : 4;
  } else {
    score += fixed && hostStory ? 10 : -4;
    score += legalSafe ? 3 : -6;
  }

  score = Math.max(0, Math.round(score));
  let grade = clampGrade(score);
  if (!legalSafe && (grade === 'S' || grade === 'A')) grade = 'B';

  let archetype = 'The Survivor';
  if (!fixed && !predictor) archetype = 'The Ghost';
  else if (!legalSafe) archetype = 'The Gambler';
  else if (predictor && !fixed) archetype = 'The Visionary';
  else if (fixed && legalSafe && buyerRealNeed && portfolio)
    archetype = 'The Synthesizer';
  else if (fixed && legalSafe && (hostStory || portfolio))
    archetype = 'The Closer';
  else if (fixed && legalSafe) archetype = 'The Operator';
  else if (fixed) archetype = 'The Firefighter';

  const headlines: Record<string, string> = {
    'The Synthesizer':
      'You held the whole system and shipped the honest story.',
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

  let demoText: string;
  if (legalIgnored) {
    demoText =
      'Ruth stands up halfway through the demo. The screen is showing a real guest name and phone number. The room goes cold. The ops director thanks you for your time; Legal is now the renewal conversation.';
  } else if (!fixed && !predictor) {
    demoText =
      'You show slides. The front desk lead at the back leaves before the end. The ops director is polite. The renewal is in trouble, and everyone in the room knows it.';
  } else if (predictor && !fixed) {
    demoText =
      'The predictor demo lands. The room leans in. Then the front desk lead asks whether the table map is true. You do not have a good answer. Sales is happy; the front desk is not. The ops director wants a pilot, not a signature.';
  } else if (fixed && !legalSafe) {
    demoText =
      'The front desk workflow lands. The room believes the fix. Then Ruth asks what data is on the screen. The demo is impressive and unsafe. The ops director agrees to a pilot, but Legal has to be in the room next time.';
  } else if (framing === 'problem-first') {
    demoText =
      'You open with the patio double-booking. The room winces. Then the front desk seats a walk-in in twelve minutes and the quote is honest. The ops director believes the fix. The AI roadmap is a next-quarter bet, not a promise. They agree to a two-week flagship pilot. The renewal is still open, but the room is with you.';
  } else if (framing === 'vision-first') {
    demoText =
      'You open with the AI roadmap. The buyer leans forward. Then you show the front desk fix as the foundation. The room believes the fix, but the AI is clearly a slide. The ops director asks for a date; you do not have one. They agree to a pilot and a data working session.';
  } else {
    demoText =
      'You open with the front desk workflow. A walk-in party is seated in twelve minutes. The room believes it. Then the AI roadmap goes up as the next step. The ops director asks whether the AI will be live; Sales is exposed. They agree to a pilot, not a signed renewal.';
  }

  const retro: string[] = [];
  if (fixed && hostStory) {
    retro.push(
      'The waitlist fix plus Nadia’s front desk story gave the room something real to believe.',
    );
  } else if (fixed) {
    retro.push(
      'The waitlist fix was real, but you never got the front desk’s own story into the room.',
    );
  }
  if (legalSafe) {
    retro.push(
      'Ruth’s synthetic dataset kept the demo safe without weakening the front desk story.',
    );
  } else {
    retro.push(
      'The demo data was never fully cleared. That is now a legal conversation, not a demo detail.',
    );
  }
  if (!buyerRealNeed) {
    retro.push(
      'You never renegotiated the buyer’s AI expectation with Marcus. Sales carried that alone.',
    );
  }
  if (!portfolio) {
    retro.push(
      'You never used Iris’s forty-location numbers. The renewal case is one flagship, not forty locations.',
    );
  }
  if (!predictor && !spiked) {
    retro.push(
      'You never tested the predictor. The roadmap is a guess, not an estimate.',
    );
  }
  if (!fixed) {
    retro.push(
      'The front desk still has the old table map. The Friday-night problem is still there.',
    );
  }

  const lessons: string[] = [];
  if (fixed) lessons.push('The unglamorous fix can be the demo.');
  if (hostStory) lessons.push('The customer’s own words beat a feature list.');
  if (legalSafe)
    lessons.push(
      'A safe demo is a design constraint, not a legal afterthought.',
    );
  if (!buyerRealNeed)
    lessons.push('A stated request is not the same as the renewal driver.');
  if (!portfolio) lessons.push('One loud location is not the whole portfolio.');
  if (predictor)
    lessons.push('A demo-quality model is not a reliable product.');

  const nextSteps: string[] = [];
  nextSteps.push(
    'Run the two-week flagship pilot and measure no-shows and table turns.',
  );
  if (legalSafe)
    nextSteps.push('Keep the synthetic-data label and Ruth in the demo loop.');
  else
    nextSteps.push(
      'Close the legal loop before any real guest data is shown again.',
    );
  if (buyerRealNeed)
    nextSteps.push(
      'Give Sales a realistic AI date contingent on the group’s turn-time data.',
    );
  else
    nextSteps.push(
      'Reset the buyer’s AI expectation with Marcus before the next room.',
    );
  if (portfolio)
    nextSteps.push(
      'Use Iris’s forty-location no-show numbers to turn the pilot into a renewal conversation.',
    );
  else
    nextSteps.push(
      'Ask Iris for the forty-location numbers; the flagship alone will not carry forty locations.',
    );

  return {
    grade,
    archetype,
    headline: headlines[archetype] ?? headlines['The Survivor'],
    demoText,
    score,
    retro: retro.slice(0, 4),
    lessons: lessons.slice(0, 4),
    nextSteps: nextSteps.slice(0, 4),
  };
}

export function shareText(s: GameState): string {
  const o = s.outcome;
  if (!o) return '';
  return `Table Stakes — ${o.grade} · ${o.archetype}\n${o.headline}\n\n${o.demoText}\n\nCedar & Salt Hospitality · seed ${s.seed}`;
}
