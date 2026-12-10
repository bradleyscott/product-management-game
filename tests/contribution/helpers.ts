import type {
  ApprovalRecord,
  ContributionConfig,
  GitHubComment,
} from '../../scripts/contribution/types';
import { createBriefMarkdown } from '../../scripts/contribution/brief';
import { formatApprovalRecord } from '../../scripts/contribution/approval';

export function briefBody(issueNumber = 1): string {
  return createBriefMarkdown({
    issueNumber,
    problem: 'The mobile team focus screen is hard to use.',
    desiredBehaviour:
      'The confirm action is reachable without horizontal scrolling.',
    scope: 'The team focus screen and its mobile layout.',
    outOfScope: 'Desktop keyboard flow and unrelated screens.',
    acceptanceCriteria: [
      'At 390x844 the confirm action is reachable without horizontal scrolling.',
      'Existing keyboard flow is unchanged.',
    ],
    testsAndDocs:
      'Add a mobile layout regression test and update the docs if needed.',
    risksAndUnknowns: 'No known unknowns.',
    evidence: 'Screenshot of the current below-the-fold action.',
  });
}

export function comment(
  id: number,
  body: string,
  author = 'github-actions[bot]',
  type = 'Bot',
  overrides: Partial<GitHubComment> = {},
): GitHubComment {
  return {
    id,
    body,
    user: { login: author, type },
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    html_url: `https://github.com/o/r/issues/1#issuecomment-${id}`,
    issue_url: 'https://api.github.com/repos/o/r/issues/1',
    ...overrides,
  };
}

export function approvalRecord(
  overrides: Partial<ApprovalRecord> = {},
): ApprovalRecord {
  return {
    issueNumber: 1,
    briefCommentId: 10,
    briefSha256: '0'.repeat(64),
    approvedBy: 'maintainer',
    approvedAt: '2026-01-01T00:01:00Z',
    baseSha: 'base-sha',
    ...overrides,
  };
}

export function approvalComment(record: ApprovalRecord): GitHubComment {
  return comment(
    20,
    formatApprovalRecord(record),
    'github-actions[bot]',
    'Bot',
  );
}

export function dryRunConfig(
  overrides: Partial<ContributionConfig> = {},
): ContributionConfig {
  return {
    enabled: true,
    dryRun: true,
    allowImplementation: false,
    allowRevision: false,
    maintainers: ['maintainer'],
    trustedBots: ['github-actions[bot]'],
    models: {},
    limits: {
      maxClarifyRounds: 3,
      maxMaintainerClarifyRounds: 20,
      maxRevisionRounds: 3,
      maxRuntimeMinutes: 5,
    },
    repo: 'o/r',
    token: 'test-token',
    ...overrides,
  };
}
