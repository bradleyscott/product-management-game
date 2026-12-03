import type { GameState, Outcome } from './types';

function demoDone(s: GameState) {
  return s.cards.filter((c) => c.tag === 'demo' && c.progress >= c.cost);
}

export function computeOutcome(s: GameState): Outcome {
  const done = demoDone(s);
  const demoValue = done.reduce((sum, c) => sum + c.value, 0);
  const visionDone = s.cards.filter(
    (c) => c.tag === 'vision' && c.progress >= c.cost,
  );
  const visionValue = visionDone.reduce((sum, c) => sum + c.value, 0);
  const minTrust = Math.min(
    s.meters.team,
    s.meters.customer,
    s.meters.exec,
  );
  const privacySafe =
    s.cards.some(
      (c) => c.id === 'privacy-anonymize' && c.progress >= c.cost,
    ) ||
    s.cards.some((c) => c.id === 'synthetic-data' && c.progress >= c.cost) ||
    !!s.flags.consent_granted ||
    !!s.flags.no_data;

  let score =
    demoValue * 0.85 +
    visionValue * 0.5 +
    (s.meters.team + s.meters.customer + s.meters.exec) * 0.42 -
    s.risk * 1.1 -
    s.designDebt * 0.55;

  if (s.meters.energy < 30) score -= 8;
  if (s.flags.demo_synth) score += 18;
  else if (s.flags.demo_honest) score += 8;
  else if (s.flags.demo_human) score += 7;
  if (s.flags.demo_vision) {
    score += s.world.visionWorthIt ? 14 : -6;
  }
  if (s.flags.tom_demo_ready) score += 4;
  if (s.flags.demo_plan) score += 3;
  if (s.flags.demo_winged_good) score += 6;
  if (s.flags.demo_winged_bad) score -= 15;
  if (s.flags.overpromised && !s.flags.walked_back) score -= 8;
  if (s.flags.privacy_ignored && !s.flags.privacy_fixed) score -= 10;
  if (!privacySafe) score -= 10;
  if (s.flags.metric_theater) score -= 5;

  score = Math.round(score);

  let archetype = 'The Survivor';
  if (done.length === 0) {
    archetype = 'The Ghost';
  } else if (s.flags.overpromised && !s.flags.walked_back && done.length < 2) {
    archetype = 'The People Pleaser';
  } else if (
    s.risk >= 55 ||
    (s.flags.privacy_ignored && !s.flags.privacy_fixed)
  ) {
    archetype = 'The Firefighter';
  } else if (s.flags.tom_vision_approved && done.length < 2) {
    archetype = 'The Visionary';
  } else if (minTrust >= 62 && done.length < 2) {
    archetype = 'The Diplomat';
  } else if (done.length >= 2 && !privacySafe) {
    archetype = 'The Gambler';
  } else if (
    done.length >= 2 &&
    s.risk < 38 &&
    minTrust >= 50 &&
    s.flags.demo_synth
  ) {
    archetype = 'The Synthesizer';
  } else if (done.length >= 2) {
    archetype = 'The Operator';
  }

  let grade = 'D';
  if (score >= 155) grade = 'S';
  else if (score >= 128) grade = 'A';
  else if (score >= 100) grade = 'B';
  else if (score >= 75) grade = 'C';

  // A great demo on data you had no right to show is not a great week.
  if (!privacySafe && (grade === 'S' || grade === 'A')) grade = 'B';

  const headlines: Record<string, string> = {
    'The Synthesizer': 'You held the whole system in your head.',
    'The Operator': 'You shipped. The room noticed.',
    'The Visionary': 'You bet on the dream. Wednesday had other plans.',
    'The Firefighter': 'You saved the demo. The next fire is already lit.',
    'The Diplomat': 'Everyone likes you. Nothing shipped.',
    'The People Pleaser': 'You said yes to everyone. The bill arrived.',
    'The Ghost': 'You protected the team from the week. The week happened anyway.',
    'The Gambler': 'You told a great story on data you should not have shown.',
    'The Survivor': 'You made it to the end. Mostly.',
  };

  let demoLine = 'You got through it. The room applauded politely.';
  if (s.flags.demo_synth) {
    demoLine = privacySafe
      ? 'You showed the crack, the fix, and the store manager who started trusting the alert again. The room exhaled.'
      : 'You showed the crack, the fix, and the store manager who started trusting the alert again — on customer data Legal never approved. Ruth watched from the back.';
  } else if (s.flags.demo_vision) {
    demoLine = s.world.visionWorthIt
      ? 'The guided first week landed exactly as Tom promised. The room leaned in.'
      : 'It was beautiful. The room admired it. Nobody asked when they could have it.';
  } else if (s.flags.demo_honest) {
    demoLine =
      'You showed them the crack and the fix. They believed the fix.';
  } else if (s.flags.demo_human) {
    demoLine =
      'The store-manager story landed. For a minute, the room was a store.';
  } else if (s.flags.demo_flashy) {
    if (s.risk >= 55) {
      demoLine =
        'A false flag appeared on the big screen with a store manager\'s own name on it. The silence had a shape.';
    } else {
      demoLine =
        'The demo wowed them. Nobody asked what was underneath. You did.';
    }
  } else if (s.flags.demo_plan) {
    demoLine =
      'You told them it was not ready. It cost you the room, or maybe earned it.';
  } else if (s.flags.demo_winged_good) {
    demoLine =
      'You winged it, and somehow the story held together. Do not do that again.';
  } else if (s.flags.demo_winged_bad) {
    demoLine =
      'You winged it. The demo did not wing back.';
  } else if (s.flags.demo_small) {
    demoLine =
      'You showed the button. It was fixed. Nobody clapped.';
  }

  const retro: Outcome['retro'] = [];

  retro.push({
    actor: 'Priya',
    role: 'Staff Engineer',
    line:
      s.meters.team < 40
        ? 'You changed the plan every time I turned around. I stopped telling you when things were on fire.'
        : done.some((c) => c.id === 'trust-fix')
          ? 'We shipped the honest version. I did not hate that.'
          : 'The demo was held together with tape. I can do that once. Not twice.',
  });

  retro.push({
    actor: 'Tom',
    role: 'Product Designer',
    line:
      s.flags.tom_overridden && !s.flags.tom_negotiated
        ? 'You got the button fixed. The experience still does not sing.'
        : s.flags.tom_negotiated
          ? 'You pushed back on the vision, but you fought for the good version. I would work with you again.'
          : s.flags.tom_vision_approved
            ? 'We were building something beautiful. We just ran out of Wednesday.'
            : 'The onboarding story was the only human thing in the room.',
  });

  retro.push({
    actor: 'Nadia',
    role: 'Customer Success Lead',
    line:
      s.meters.customer >= 60
        ? 'Meridian renewed. They said you listened.'
        : s.flags.nadia_dismissed
          ? 'I stopped escalating because it did not seem to matter. That is on me too.'
          : 'Next time, tell me what you can actually do. I can work with that.',
  });

  retro.push({
    actor: 'Iris',
    role: 'Data Scientist',
    line: s.flags.metric_theater
      ? 'The number you showed was technically true. That is the worst kind.'
      : s.facts.onboarding_churn_driver
        ? 'You found the real story. Most people stop at the metric.'
        : 'You asked a good question once. It was enough.',
  });

  if (s.flags.overpromised && !s.flags.walked_back) {
    retro.push({
      actor: 'Marcus',
      role: 'Sales Lead',
      line: 'I have a date I cannot deliver. Thanks for that.',
    });
  }

  if (!privacySafe) {
    retro.push({
      actor: 'Ruth',
      role: 'Privacy Counsel',
      line: 'I asked one question on Monday. You never answered it. Legal remembers.',
    });
  }

  if (s.flags.board_missed) {
    retro.push({
      actor: 'Dana',
      role: 'VP Product',
      line: 'I wrote the pre-read at 11pm. The board asked why the PM was not across it.',
    });
  }

  const lessons: string[] = [];
  if (s.facts.breadth_checked) lessons.push('Loud is not broad.');
  if (s.flags.tom_negotiated) {
    lessons.push('Scope is a negotiation, not a decree.');
  }
  if (done.some((c) => c.id === 'trust-fix')) {
    lessons.push('The honest demo is the stronger demo.');
  }
  if (privacySafe) {
    lessons.push('Trust is a constraint, not a slide.');
  }
  if (s.flags.overpromised) {
    lessons.push('Every promise is a card. Cards have weight.');
  }
  if (s.risk >= 45) {
    lessons.push('Delayed consequences are still consequences.');
  }
  if (lessons.length === 0) {
    lessons.push('The week is a system. It will teach you again.');
  }

  return {
    archetype,
    grade,
    score,
    headline: headlines[archetype] ?? headlines['The Survivor'],
    demoLine,
    retro,
    lessons: lessons.slice(0, 4),
  };
}

export function shareText(s: GameState): string {
  const o = s.outcome;
  if (!o) return '';
  return `Ship It — ${o.grade} · ${o.archetype}\n${o.headline}\n\n"${o.demoLine}"\n\nPlayed the week at Northlight.`;
}
