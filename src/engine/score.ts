import { getLegalTier, isLegalSafe } from './legal';
import {
  DEMO_TEXT,
  HEADLINES,
  LESSONS,
  NEXT_STEPS,
  RETRO,
} from './outcome-content';
import type { GameState, Outcome, ScorePart } from './types';

export const GRADES: Outcome['grade'][] = ['S', 'A', 'B', 'C', 'D'];

export const ARCHETYPES = [
  'The Synthesizer',
  'The Closer',
  'The Operator',
  'The Firefighter',
  'The Showman',
  'The Visionary',
  'The Ghost',
  'The Gambler',
  'The Survivor',
] as const;

const GRADE_THRESHOLDS: Array<[number, Outcome['grade']]> = [
  [135, 'S'],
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
  const portfolio = !!s.flags.portfolio_case;
  const buyerRealNeed = !!s.facts.buyer_real_need;
  const hostStoryLearned = !!s.facts.host_story;
  const hostStory = hostStoryLearned && !!s.flags.host_story_ready;
  const engEstimates = !!s.facts.eng_estimates;
  const dataDependency = !!s.facts.data_dependency;
  const portfolioInsight = !!s.facts.portfolio_insight;
  const portfolioData = !!s.facts.portfolio_data;
  const hostScale = !!s.facts.host_scale;
  const roadmapAgreed = !!s.facts.roadmap_agreed;
  const buyerReset = !!s.facts.buyer_reset;
  const buyerDatePressure = !!s.facts.buyer_date_pressure;
  const predictorEffort = !!s.facts.predictor_effort;
  const scopeLimit = !!s.facts.scope_limit;
  const demoProof = !!s.facts.demo_proof;
  const adoptionMetric = !!s.facts.adoption_metric;
  const hostBlame = !!s.facts.host_blame;
  const askPortfolio = !!s.flags.ask_portfolio;
  const fixRecommended = !!s.flags.fix_recommended;
  const demoTrick = !!s.flags.demo_trick;
  const portfolioSuppressed = !!s.flags.portfolio_suppressed;

  const legalTier = getLegalTier(s);
  const legalSafe = isLegalSafe(legalTier);
  const legalIgnored = legalTier === 'ignored';
  const legalPulled = legalTier === 'pulled';
  const legalClean = legalTier === 'clean';

  let score = 50;
  const breakdown: ScorePart[] = [{ label: 'Base', points: 50 }];
  const add = (label: string, points: number, when = true) => {
    if (!when) return;
    score += points;
    breakdown.push({ label, points });
  };

  // Product outcome.
  add('Waitlist fix', 36, fixed);
  add('Front desk story in the room', 8, hostStory);
  add('Front desk story learned', 6, hostStoryLearned);
  add('Forty-location slide', 12, portfolio && portfolioData);
  add('Flagship slide only', 6, portfolio && !portfolioData);
  add('Forty-location numbers', 4, portfolioData);
  add('AI predictor demo', 16, predictor);

  // Process and discovery.
  add('Portfolio insight', 3, portfolioInsight);
  add('Buyer real need', 8, buyerRealNeed);
  add('Predictor tested first', 4, spiked);
  add('Engineering estimate', 2, engEstimates);
  add('Data dependency', 3, dataDependency);
  add('Front desk scale', 1, hostScale);
  add('Dated AI roadmap', 3, roadmapAgreed);
  add('Buyer expectation reset', 2, buyerReset);
  add('Buyer date pressure', -2, buyerDatePressure);
  add('Fix before AI', 3, fixRecommended);
  add('Demo proof defined', 2, demoProof);
  add('Adoption test', 2, adoptionMetric);
  add('Predictor effort mapped', 2, predictorEffort);
  add('Scope limit named', 1, scopeLimit);
  add('Portfolio lead', 1, askPortfolio);

  // Process mistakes and legal state.
  add('Front desk blamed', -2, hostBlame);
  add('Predictor dressed up', -8, demoTrick);
  add('Portfolio numbers suppressed', -4, portfolioSuppressed);
  add('Legal signed off', 12, legalTier === 'signed-off');
  add('Legal safe, unsigned', 9, legalTier === 'clean');
  add('Guest story pulled', 5, legalTier === 'pulled');
  add('Legal ignored', -30, legalIgnored);
  add('No safe data', -18, legalTier === 'none');
  add('No product progress', -22, !fixed && !predictor);
  add('Buyer need missed', -4, !buyerRealNeed);
  add('Portfolio missed', -4, !portfolio);

  if (framing === 'host-first') {
    add('Front desk first', 8, fixed);
    add('Front desk story in framing', 4, hostStory);
    add('No AI demo', -2, !predictor);
  } else if (framing === 'vision-first') {
    add('Vision first', 10, predictor);
    add('Buyer reset', 4, buyerRealNeed);
    add('No fix', -4, !fixed);
  } else {
    add('Problem first', 10, fixed && hostStory);
    add('Problem without proof', -4, !(fixed && hostStory));
    add('Legal coherence', 3, legalSafe);
    add('Legal risk', -6, !legalSafe);
  }

  score = Math.max(0, Math.round(score));
  let grade = clampGrade(score);
  if (!legalSafe && (grade === 'S' || grade === 'A')) grade = 'B';

  const archetypes: Array<[boolean, string]> = [
    [legalIgnored, 'The Gambler'],
    [!fixed && !predictor, 'The Ghost'],
    [predictor && !fixed, 'The Visionary'],
    [fixed && predictor, 'The Showman'],
    [fixed && buyerRealNeed && portfolio && hostStory, 'The Synthesizer'],
    [fixed && (hostStory || portfolio), 'The Closer'],
    [fixed && (buyerRealNeed || portfolio || hostStory), 'The Operator'],
    [fixed, 'The Firefighter'],
  ];
  const archetype = archetypes.find(([when]) => when)?.[1] ?? 'The Survivor';

  const dateLine = roadmapAgreed
    ? 'Sales has a date.'
    : 'Sales does not have one.';
  let demoText: string;
  if (legalIgnored) {
    demoText = DEMO_TEXT.ignored;
  } else if (legalPulled) {
    demoText = DEMO_TEXT.pulled;
  } else if (demoTrick && predictor) {
    demoText = DEMO_TEXT.trick;
  } else if (!fixed && !predictor) {
    demoText = DEMO_TEXT.nothing;
  } else if (predictor && !fixed) {
    demoText = DEMO_TEXT.predictor;
  } else if (fixed && !legalSafe) {
    demoText = DEMO_TEXT.unsafe;
  } else if (framing === 'problem-first' && !hostStory) {
    demoText = DEMO_TEXT.problemNoStory;
  } else if (framing === 'problem-first') {
    demoText = predictor
      ? DEMO_TEXT.problemAi.replace('{date}', dateLine)
      : DEMO_TEXT.problem;
  } else if (framing === 'vision-first') {
    demoText = predictor
      ? DEMO_TEXT.visionAi.replace('{date}', dateLine)
      : DEMO_TEXT.vision;
  } else if (framing === 'host-first' && !hostStory) {
    demoText = DEMO_TEXT.hostNoStory;
  } else {
    demoText = predictor
      ? DEMO_TEXT.hostAi.replace('{date}', dateLine)
      : DEMO_TEXT.host;
  }

  const retro: string[] = [];
  if (fixed && hostStory) retro.push(RETRO.fixedWithStory);
  else if (fixed) retro.push(RETRO.fixed);
  if (hostStoryLearned && !hostStory) retro.push(RETRO.hostStoryUnused);
  if (legalPulled) retro.push(RETRO.legalPulled);
  else if (legalClean) retro.push(RETRO.legalClean);
  else retro.push(legalSafe ? RETRO.legalSafe : RETRO.legalUnsafe);
  if (demoTrick) retro.push(RETRO.demoTrick);
  if (buyerDatePressure) retro.push(RETRO.buyerDatePressure);
  if (roadmapAgreed) retro.push(RETRO.roadmapOk);
  if (buyerReset) retro.push(RETRO.buyerReset);
  if (fixRecommended) retro.push(RETRO.fixRecommended);
  if (hostBlame) retro.push(RETRO.blamedStaff);
  if (portfolioSuppressed) retro.push(RETRO.portfolioSuppressed);
  if (demoProof) retro.push(RETRO.demoProof);
  if (adoptionMetric) retro.push(RETRO.adoptionMetric);
  if (predictorEffort) retro.push(RETRO.predictorEffort);
  if (scopeLimit) retro.push(RETRO.scopeForced);
  if (askPortfolio) retro.push(RETRO.askPortfolio);
  if (!buyerRealNeed) retro.push(RETRO.noBuyerNeed);
  if (!portfolio) retro.push(RETRO.noPortfolio);
  if (!predictor && !spiked) retro.push(RETRO.noPredictor);
  if (!fixed) retro.push(RETRO.noFix);

  const lessons: string[] = [];
  if (fixed) lessons.push(LESSONS.fixed);
  if (hostStory) lessons.push(LESSONS.hostStory);
  if (hostStoryLearned && !hostStory) lessons.push(LESSONS.hostStoryUnused);
  if (legalSafe) lessons.push(LESSONS.legalSafe);
  if (demoTrick) lessons.push(LESSONS.demoTrick);
  if (!buyerRealNeed) lessons.push(LESSONS.noBuyerNeed);
  if (!portfolio) lessons.push(LESSONS.noPortfolio);
  if (predictor) lessons.push(LESSONS.predictor);
  if (dataDependency || predictorEffort || scopeLimit)
    lessons.push(LESSONS.process);

  const nextSteps: string[] = [NEXT_STEPS.pilot];
  if (demoTrick) nextSteps.push(NEXT_STEPS.demoTrick);
  if (buyerDatePressure) nextSteps.push(NEXT_STEPS.buyerDate);
  if (portfolioSuppressed) nextSteps.push(NEXT_STEPS.portfolioSuppressed);
  if (adoptionMetric) nextSteps.push(NEXT_STEPS.adoption);
  nextSteps.push(legalSafe ? NEXT_STEPS.legalSafe : NEXT_STEPS.legalUnsafe);
  nextSteps.push(buyerRealNeed ? NEXT_STEPS.buyer : NEXT_STEPS.noBuyer);
  nextSteps.push(portfolio ? NEXT_STEPS.portfolio : NEXT_STEPS.noPortfolio);

  return {
    grade,
    archetype,
    headline: HEADLINES[archetype] ?? HEADLINES['The Survivor'],
    demoText,
    score,
    breakdown,
    retro: retro.slice(0, 8),
    lessons: lessons.slice(0, 6),
    nextSteps: nextSteps.slice(0, 6),
  };
}
