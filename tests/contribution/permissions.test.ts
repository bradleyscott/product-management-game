import { describe, expect, it } from 'vitest';
import {
  isBotActor,
  isMaintainerActor,
  isMaintainerPermission,
} from '../../scripts/contribution/permissions';

describe('contribution permissions', () => {
  it('accepts write, maintain, and admin permissions', () => {
    expect(isMaintainerPermission('write')).toBe(true);
    expect(isMaintainerPermission('maintain')).toBe(true);
    expect(isMaintainerPermission('admin')).toBe(true);
  });

  it('rejects read and triage permissions', () => {
    expect(isMaintainerPermission('read')).toBe(false);
    expect(isMaintainerPermission('triage')).toBe(false);
  });

  it('allows an explicit maintainer allowlist entry', () => {
    expect(isMaintainerActor('alice', 'read', ['alice'])).toBe(true);
    expect(isMaintainerActor('bob', 'read', ['alice'])).toBe(false);
  });

  it('recognizes bot actors by type and login suffix', () => {
    expect(isBotActor({ login: 'github-actions[bot]', type: 'Bot' })).toBe(
      true,
    );
    expect(isBotActor({ login: 'renovate[bot]', type: 'User' })).toBe(true);
    expect(isBotActor({ login: 'alice', type: 'User' })).toBe(false);
  });
});
