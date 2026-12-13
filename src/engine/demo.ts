import { ACTORS } from './content';
import { getLegalTier, isLegalSafe, legalStatusLabel } from './legal';
import type { GameState } from './types';

export type ReadinessStatus = 'ready' | 'workable' | 'risk';

export interface DemoAssetStatus {
  id: string;
  label: string;
  ready: boolean;
  note: string;
}

export interface FramingReadiness {
  id: string;
  status: ReadinessStatus;
  missing: string[];
  note: string;
}

export interface DemoReadiness {
  assets: DemoAssetStatus[];
  legal: {
    tier: ReturnType<typeof getLegalTier>;
    label: string;
    safe: boolean;
    risk: boolean;
  };
  framings: Record<string, FramingReadiness>;
}

export function getDemoReadiness(s: GameState): DemoReadiness {
  const fixed = !!s.flags.waitlist_fixed;
  const predictor = !!s.flags.predictor_built;
  const hostStory = !!s.facts.host_story && !!s.flags.host_story_ready;
  const portfolio = !!s.flags.portfolio_case;
  const buyer = !!s.facts.buyer_real_need;
  const legalTier = getLegalTier(s);
  const legalSafe = isLegalSafe(legalTier);
  const legalRisk = legalTier === 'none' || legalTier === 'ignored';
  const legalLabel = legalStatusLabel(legalTier);

  const assets: DemoAssetStatus[] = [
    {
      id: 'fix',
      label: 'Waitlist fix',
      ready: fixed,
      note: fixed ? 'Shipped' : 'Not built',
    },
    {
      id: 'story',
      label: 'Front desk story',
      ready: hostStory,
      note: hostStory
        ? `${ACTORS.nadia.name}’s story is in the room`
        : s.facts.host_story
          ? 'Story learned, not in the demo'
          : 'No story yet',
    },
    {
      id: 'portfolio',
      label: 'Portfolio slide',
      ready: portfolio,
      note: portfolio
        ? s.facts.portfolio_data
          ? 'Group numbers'
          : 'Flagship only'
        : 'Not built',
    },
    {
      id: 'ai',
      label: 'AI predictor',
      ready: predictor,
      note: predictor ? 'Demo build' : 'Roadmap only',
    },
    {
      id: 'buyer',
      label: 'Buyer reset',
      ready: buyer,
      note: buyer ? 'Sales knows the real need' : 'Sales is exposed',
    },
    {
      id: 'legal',
      label: 'Legal data',
      ready: legalSafe,
      note: legalLabel,
    },
  ];

  const legalNote = legalRisk
    ? `Legal risk: ${legalLabel}`
    : `Legal: ${legalLabel}`;

  const hostMissing: string[] = [];
  if (!fixed) hostMissing.push('the waitlist fix');
  if (!hostStory) hostMissing.push(`${ACTORS.nadia.name}’s story`);
  const hostStatus: ReadinessStatus = legalRisk
    ? 'risk'
    : hostMissing.length === 0
      ? 'ready'
      : 'workable';

  const visionMissing: string[] = [];
  if (!predictor) visionMissing.push('a built AI demo');
  if (!buyer) visionMissing.push('a buyer reset');
  const visionStatus: ReadinessStatus = legalRisk
    ? 'risk'
    : predictor && buyer
      ? 'ready'
      : 'workable';

  const problemMissing: string[] = [];
  if (!hostStory) problemMissing.push(`${ACTORS.nadia.name}’s story`);
  if (!fixed) problemMissing.push('the waitlist fix');
  const problemStatus: ReadinessStatus = legalRisk
    ? 'risk'
    : problemMissing.length === 0
      ? 'ready'
      : 'workable';

  return {
    assets,
    legal: {
      tier: legalTier,
      label: legalLabel,
      safe: legalSafe,
      risk: legalRisk,
    },
    framings: {
      'host-first': {
        id: 'host-first',
        status: hostStatus,
        missing: hostMissing,
        note:
          hostMissing.length === 0
            ? legalNote
            : `Missing ${hostMissing.join(' and ')}. ${legalNote}`,
      },
      'vision-first': {
        id: 'vision-first',
        status: visionStatus,
        missing: visionMissing,
        note:
          visionMissing.length === 0
            ? legalNote
            : `Workable: ${visionMissing.join(', ')}. ${legalNote}`,
      },
      'problem-first': {
        id: 'problem-first',
        status: problemStatus,
        missing: problemMissing,
        note:
          problemMissing.length === 0
            ? legalNote
            : `Missing ${problemMissing.join(' and ')}. ${legalNote}`,
      },
    },
  };
}
