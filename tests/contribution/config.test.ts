import { describe, expect, it } from 'vitest';
import { readConfig } from '../../scripts/contribution/config';

describe('contribution config', () => {
  it('defaults the maintainer clarification limit to 20', () => {
    expect(readConfig({}).limits.maxMaintainerClarifyRounds).toBe(20);
  });

  it('reads a configured maintainer clarification limit', () => {
    const config = readConfig({
      CONTRIBUTION_MAX_MAINTAINER_CLARIFY_ROUNDS: '5',
    });
    expect(config.limits.maxMaintainerClarifyRounds).toBe(5);
  });
});
