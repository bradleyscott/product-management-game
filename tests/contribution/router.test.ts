import { describe, expect, it } from 'vitest';
import { classifyEvent } from '../../scripts/contribution/router';
import { dryRunConfig } from './helpers';

const config = dryRunConfig();

describe('contribution event routing', () => {
  it('routes a new issue to clarification', () => {
    expect(
      classifyEvent(
        {
          eventName: 'issues',
          action: 'opened',
          sender: { login: 'submitter', type: 'User' },
          issue: { number: 7 },
        },
        config,
      ),
    ).toMatchObject({ kind: 'clarify', issueNumber: 7 });
  });

  it('ignores bot-authored events', () => {
    expect(
      classifyEvent(
        {
          eventName: 'issue_comment',
          action: 'created',
          sender: { login: 'github-actions[bot]', type: 'Bot' },
          issue: { number: 7 },
          comment: {
            id: 1,
            body: '/approve 2',
            user: { login: 'github-actions[bot]', type: 'Bot' },
          },
        },
        config,
      ).kind,
    ).toBe('ignore');
  });

  it('routes an approval command', () => {
    expect(
      classifyEvent(
        {
          eventName: 'issue_comment',
          action: 'created',
          sender: { login: 'maintainer', type: 'User' },
          issue: { number: 7 },
          comment: {
            id: 1,
            body: '/approve #issuecomment-2',
            user: { login: 'maintainer', type: 'User' },
          },
        },
        config,
      ),
    ).toMatchObject({ kind: 'approve', issueNumber: 7, commentId: 1 });
  });

  it('routes a bare approval command', () => {
    expect(
      classifyEvent(
        {
          eventName: 'issue_comment',
          action: 'created',
          sender: { login: 'maintainer', type: 'User' },
          issue: { number: 7 },
          comment: {
            id: 1,
            body: '/approve',
            user: { login: 'maintainer', type: 'User' },
          },
        },
        config,
      ),
    ).toMatchObject({ kind: 'approve', issueNumber: 7, commentId: 1 });
  });

  it('routes a changes-requested review to revision', () => {
    expect(
      classifyEvent(
        {
          eventName: 'pull_request_review',
          action: 'submitted',
          sender: { login: 'maintainer', type: 'User' },
          pull_request: { number: 12 },
          review: {
            id: 3,
            state: 'changes_requested',
            user: { login: 'maintainer', type: 'User' },
          },
        },
        config,
      ),
    ).toMatchObject({ kind: 'revise', prNumber: 12, reviewId: 3 });
  });

  it('ignores an approving review; humans merge', () => {
    expect(
      classifyEvent(
        {
          eventName: 'pull_request_review',
          action: 'submitted',
          sender: { login: 'maintainer', type: 'User' },
          pull_request: { number: 12 },
          review: {
            id: 3,
            state: 'approved',
            user: { login: 'maintainer', type: 'User' },
          },
        },
        config,
      ).kind,
    ).toBe('ignore');
  });

  it('invalidates approval when a labeled issue is edited', () => {
    expect(
      classifyEvent(
        {
          eventName: 'issues',
          action: 'edited',
          sender: { login: 'submitter', type: 'User' },
          issue: {
            number: 7,
            labels: [{ name: 'contribution:approved' }],
          },
        },
        config,
      ).kind,
    ).toBe('invalidate');
  });

  it('starts clarification when the admission label is applied', () => {
    expect(
      classifyEvent(
        {
          eventName: 'issues',
          action: 'labeled',
          sender: { login: 'maintainer', type: 'User' },
          issue: {
            number: 7,
            labels: [{ name: 'contribution:clarify' }],
          },
        },
        config,
      ),
    ).toMatchObject({ kind: 'clarify', issueNumber: 7 });

    expect(
      classifyEvent(
        {
          eventName: 'issues',
          action: 'labeled',
          sender: { login: 'maintainer', type: 'User' },
          issue: {
            number: 7,
            labels: [{ name: 'contribution:clarifying' }],
          },
        },
        config,
      ).kind,
    ).toBe('ignore');
  });

  it('supports manual dispatch for each operation', () => {
    const base = {
      eventName: 'workflow_dispatch',
      sender: { login: 'maintainer', type: 'User' },
    };
    expect(
      classifyEvent(
        {
          ...base,
          inputs: {
            action: 'implement',
            issue_number: '7',
            approval_comment_id: '20',
          },
        },
        config,
      ),
    ).toMatchObject({
      kind: 'implement',
      issueNumber: 7,
      approvalCommentId: 20,
    });
    expect(
      classifyEvent(
        {
          ...base,
          inputs: { action: 'revise', pr_number: '12', review_id: '3' },
        },
        config,
      ),
    ).toMatchObject({ kind: 'revise', prNumber: 12, reviewId: 3 });
  });
});
