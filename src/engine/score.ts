import { getLegalTier, isLegalSafe } from './legal';
import {
  DEMO_TEXT,
  HEADLINES,
  LESSONS,
  NEXT_STEPS,
  RETRO,
} from './outcome-content';
import type { GameState, Outcome } from './types';

const GRADE_THRESHOLDS: Array<[number, Outcome['grade']]> = [
  [150, 'S'],
  [115, 'A'],
  [95, 'B'],
  [70, 'C'],
];

function clampGrade(score: number): Outcome['grade'] {
  return GRADE_THRESHOLDS.find(([min]) => score >= min)?.[1] ?? 'D';
}

export function computeOutcome(s: GameState, framing: string): Outcome {
  const fixed = !!s.flags.waitlist_fixed;
  const predictor = !!s.flags.predictor_built;
  const spiked = !!s.flags.predictor_spiked;
  const legalTier = getLegalTier(s);
  const legalSafe = isLegalSafe(legalTier);
  const legalIgnored = legalTier === 'ignored';
  const legalPulled = legalTier === 'pulled';
  const legalClean = legalTier === 'clean';
  const portfolio = !!s.flags.portfolio_case;
  const buyerRealNeed = !!s.facts.buyer_real_need;
  const hostStory = !!s.facts.host_story;
  const engEstimates = !!s.facts.eng_estimates;

  const scoreParts: Array<[boolean, number]> = [
    [fixed, 36],
    [hostStory, 10],
    [portfolio, 12],
    [buyerRealNeed, 8],
    [legalSafe, 12],
    [predictor, 16],
    [spiked && !predictor, 4],
    [engEstimates, 2],
    [legalIgnored, -22],
    [!legalSafe, -18],
    [!fixed && !predictor, -22],
    [!buyerRealNeed, -4],
    [!portfolio, -4],
  ];
  let score = 50;
  for (const [when, delta] of scoreParts) if (when) score += delta;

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

  const archetypes: Array<[boolean, string]> = [
    [!fixed && !predictor, 'The Ghost'],
    [!legalSafe, 'The Gambler'],
    [predictor && !fixed, 'The Visionary'],
    [fixed && legalSafe && buyerRealNeed && portfolio, 'The Synthesizer'],
    [fixed && legalSafe && (hostStory || portfolio), 'The Closer'],
    [fixed && legalSafe, 'The Operator'],
    [fixed, 'The Firefighter'],
  ];
  const archetype = archetypes.find(([when]) => when)?.[1] ?? 'The Survivor';

  const demoCases: Array<[boolean, keyof typeof DEMO_TEXT]> = [
    [legalIgnored, 'ignored'],
    [legalPulled, 'pulled'],
    [!fixed && !predictor, 'nothing'],
    [predictor && !fixed, 'predictor'],
    [fixed && !legalSafe, 'unsafe'],
    [framing === 'problem-first', 'problem'],
    [framing === 'vision-first', 'vision'],
  ];
  const demoText = DEMO_TEXT[demoCases.find(([when]) => when)?.[1] ?? 'host'];

  const retro: string[] = [];
  if (fixed && hostStory) retro.push(RETRO.fixedWithStory);
  else if (fixed) retro.push(RETRO.fixed);
  if (legalPulled) retro.push(RETRO.legalPulled);
  else if (legalClean) retro.push(RETRO.legalClean);
  else retro.push(legalSafe ? RETRO.legalSafe : RETRO.legalUnsafe);
  if (!buyerRealNeed) retro.push(RETRO.noBuyerNeed);
  if (!portfolio) retro.push(RETRO.noPortfolio);
  if (!predictor && !spiked) retro.push(RETRO.noPredictor);
  if (!fixed) retro.push(RETRO.noFix);

  const lessons: string[] = [];
  if (fixed) lessons.push(LESSONS.fixed);
  if (hostStory) lessons.push(LESSONS.hostStory);
  if (legalSafe) lessons.push(LESSONS.legalSafe);
  if (!buyerRealNeed) lessons.push(LESSONS.noBuyerNeed);
  if (!portfolio) lessons.push(LESSONS.noPortfolio);
  if (predictor) lessons.push(LESSONS.predictor);

  const nextSteps: string[] = [NEXT_STEPS.pilot];
  nextSteps.push(legalSafe ? NEXT_STEPS.legalSafe : NEXT_STEPS.legalUnsafe);
  nextSteps.push(buyerRealNeed ? NEXT_STEPS.buyer : NEXT_STEPS.noBuyer);
  nextSteps.push(portfolio ? NEXT_STEPS.portfolio : NEXT_STEPS.noPortfolio);

  return {
    grade,
    archetype,
    headline: HEADLINES[archetype] ?? HEADLINES['The Survivor'],
    demoText,
    score,
    retro: retro.slice(0, 4),
    lessons: lessons.slice(0, 4),
    nextSteps: nextSteps.slice(0, 4),
  };
}
