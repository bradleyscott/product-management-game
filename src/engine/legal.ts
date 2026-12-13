import type { GameState } from './types';

/**
 * The legal state of the demo data, independent of the product story.
 * Deliberate ignore wins over every safe state; a pulled guest story wins over
 * a clean dataset because the demo will not use the dataset.
 */
export type LegalTier = 'ignored' | 'pulled' | 'signed-off' | 'clean' | 'none';

export function getLegalTier(s: GameState): LegalTier {
  if (s.flags.legal_ignored) return 'ignored';
  if (s.flags.no_guest_story) return 'pulled';
  if (s.flags.demo_data_safe) {
    return s.flags.legal_review ? 'signed-off' : 'clean';
  }
  return 'none';
}

export function isLegalSafe(tier: LegalTier): boolean {
  return tier === 'signed-off' || tier === 'clean' || tier === 'pulled';
}

export function legalStatusLabel(tier: LegalTier): string {
  switch (tier) {
    case 'signed-off':
      return 'Synthetic data signed off';
    case 'clean':
      return 'Synthetic data safe, not signed off';
    case 'pulled':
      return 'Guest story pulled; safe but thinner';
    case 'none':
      return 'No safe demo data';
    case 'ignored':
      return 'Real guest data; legal will stop the demo';
  }
}
