import { describe, expect, it } from 'vitest';
import {
  ALL_CONTRIBUTION_LABELS,
  canImplement,
  initialState,
  LABELS,
  phaseFromLabels,
  transition,
} from '../../scripts/contribution/state';

const at = '2026-01-01T00:00:00Z';

function ready() {
  let result = transition(initialState(1, at), { type: 'issue-opened', at });
  result = transition(result.state, {
    type: 'brief-ready',
    commentId: 10,
    sha256: 'a'.repeat(64),
    at,
  });
  return result.state;
}

function approved() {
  const state = ready();
  return transition(state, {
    type: 'approval-valid',
    briefCommentId: 10,
    briefSha256: 'a'.repeat(64),
    approvalCommentId: 20,
    at,
  }).state;
}

describe('contribution state', () => {
  it('moves from issue to brief to approval to implementation', () => {
    const opened = transition(initialState(1, at), {
      type: 'issue-opened',
      at,
    });
    expect(opened.state.phase).toBe('clarifying');

    const briefed = transition(opened.state, {
      type: 'brief-ready',
      commentId: 10,
      sha256: 'a'.repeat(64),
      at,
    });
    expect(briefed.state.phase).toBe('ready');

    const approvedState = transition(briefed.state, {
      type: 'approval-valid',
      briefCommentId: 10,
      briefSha256: 'a'.repeat(64),
      approvalCommentId: 20,
      at,
    });
    expect(approvedState.state.phase).toBe('approved');
    expect(canImplement(approvedState.state)).toBe(true);
    expect(approvedState.actions).toContainEqual(
      expect.objectContaining({ type: 'dispatch-implementation' }),
    );

    const implementing = transition(approvedState.state, {
      type: 'implementation-started',
      at,
    });
    expect(implementing.state.phase).toBe('implementing');
  });

  it('refuses implementation without approval', () => {
    const result = transition(ready(), { type: 'implementation-started', at });
    expect(result.error).toMatch(/not authorized/);
    expect(result.state.phase).toBe('ready');
  });

  it('does not approve from an unready state', () => {
    const result = transition(initialState(1, at), {
      type: 'approval-valid',
      briefCommentId: 10,
      briefSha256: 'a'.repeat(64),
      approvalCommentId: 20,
      at,
    });
    expect(result.error).toMatch(/not allowed/);
  });

  it('invalidates approval and returns to ready', () => {
    const result = transition(approved(), { type: 'approval-invalidated', at });
    expect(result.state.phase).toBe('ready');
    expect(result.state.approvalCommentId).toBeUndefined();
    expect(result.actions).toContainEqual(
      expect.objectContaining({ type: 'comment' }),
    );
  });

  it('never proposes a merge action', () => {
    const phases = [ready(), approved()];
    for (const state of phases) {
      const result = transition(state, { type: 'blocked', at });
      expect(result.actions.map((action) => action.type)).not.toContain(
        'merge',
      );
    }
  });

  it('maps labels back to phases', () => {
    expect(phaseFromLabels([LABELS.ready])).toBe('ready');
    expect(phaseFromLabels(['unrelated'])).toBe('idle');
    expect(ALL_CONTRIBUTION_LABELS).toContain(LABELS.approved);
  });
});
