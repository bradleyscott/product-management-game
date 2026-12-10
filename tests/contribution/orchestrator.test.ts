import { describe, expect, it } from 'vitest';
import { FakeGitHubClient } from './fakes';
import {
  approveIssue,
  clarifyIssue,
  implementIssue,
  invalidateApproval,
  revisePullRequest,
  runEvent,
} from '../../scripts/contribution/orchestrator';
import { DryRunAgentRunner } from '../../scripts/contribution/agents';
import { formatApprovalRecord } from '../../scripts/contribution/approval';
import { hashBrief } from '../../scripts/contribution/brief';
import { approvalRecord, briefBody, dryRunConfig } from './helpers';

function setupApprovedIssue(
  input: {
    dryRun?: boolean;
    allowImplementation?: boolean;
    allowRevision?: boolean;
  } = {},
) {
  const client = new FakeGitHubClient();
  client.setIssue({
    number: 1,
    title: 'Mobile focus',
    body: 'Fixes the mobile screen.',
  });
  client.setPermission('maintainer', 'write');
  const brief = client.addComment(1, briefBody(), 'github-actions[bot]', 'Bot');
  const approvalComment = client.addComment(
    1,
    `/approve #issuecomment-${brief.id}`,
    'maintainer',
    'User',
  );
  const config = dryRunConfig({
    dryRun: input.dryRun ?? true,
    allowImplementation: input.allowImplementation ?? false,
    allowRevision: input.allowRevision ?? false,
  });
  return { client, brief, approvalComment, config };
}

function setupRecordedApproval(
  input: {
    allowImplementation?: boolean;
    allowRevision?: boolean;
  } = {},
) {
  const setup = setupApprovedIssue({
    dryRun: true,
    allowImplementation: input.allowImplementation,
    allowRevision: input.allowRevision,
  });
  const record = approvalRecord({
    briefCommentId: setup.brief.id,
    briefSha256: hashBrief(setup.brief.body),
  });
  const recordComment = setup.client.addComment(
    1,
    formatApprovalRecord(record),
    'github-actions[bot]',
    'Bot',
  );
  return { ...setup, record, recordComment };
}

describe('contribution orchestration', () => {
  it('dry-run clarification posts a notice and does not create a brief', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    const result = await clarifyIssue(
      { client, config: dryRunConfig(), runner: new DryRunAgentRunner() },
      1,
    );
    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/Dry-run/);
    expect(client.postedComments).toHaveLength(1);
    expect(client.postedComments[0].body).toContain('[dry-run]');
    expect(client.labels.get(1)).toContain('contribution:clarifying');
  });

  it('dry-run clarification is idempotent for a repeated event', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    const deps = {
      client,
      config: dryRunConfig(),
      runner: new DryRunAgentRunner(),
    };
    await clarifyIssue(deps, 1);
    await clarifyIssue(deps, 1);
    expect(client.postedComments).toHaveLength(1);
  });

  it('validates a maintainer approval and does not authorize implementation in dry-run', async () => {
    const { client, approvalComment, config } = setupApprovedIssue();
    const result = await approveIssue(
      { client, config, runner: new DryRunAgentRunner() },
      1,
      approvalComment.id,
    );
    expect(result.ok).toBe(true);
    expect(result.approval?.approvedBy).toBe('maintainer');
    expect(client.labels.get(1)).not.toContain('contribution:approved');
    expect(client.postedComments.at(-1)?.body).toContain(
      '[dry-run] Approval validated',
    );
  });

  it('binds a bare /approve to the latest brief', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    client.setPermission('maintainer', 'write');
    const first = client.addComment(
      1,
      briefBody(),
      'github-actions[bot]',
      'Bot',
    );
    const latest = client.addComment(
      1,
      `${briefBody()}\n\nExtra evidence from the reporter.\n`,
      'github-actions[bot]',
      'Bot',
    );
    const approval = client.addComment(1, '/approve', 'maintainer', 'User');
    const result = await approveIssue(
      { client, config: dryRunConfig(), runner: new DryRunAgentRunner() },
      1,
      approval.id,
    );
    expect(result.ok).toBe(true);
    expect(result.approval?.briefCommentId).toBe(latest.id);
    expect(result.approval?.briefCommentId).not.toBe(first.id);
    expect(result.approval?.briefSha256).toBe(hashBrief(latest.body));
  });

  it('rejects a bare /approve when no brief exists', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    client.setPermission('maintainer', 'write');
    const approval = client.addComment(1, '/approve', 'maintainer', 'User');
    await expect(
      approveIssue(
        { client, config: dryRunConfig(), runner: new DryRunAgentRunner() },
        1,
        approval.id,
      ),
    ).rejects.toThrow(/needs an implementation brief/);
  });

  it('rejects an unauthorized approval', async () => {
    const { client, brief, config } = setupApprovedIssue();
    client.setPermission('not-a-maintainer', 'read');
    const unauthorized = client.addComment(
      1,
      `/approve #issuecomment-${brief.id}`,
      'not-a-maintainer',
      'User',
    );
    await expect(
      approveIssue(
        { client, config, runner: new DryRunAgentRunner() },
        1,
        unauthorized.id,
      ),
    ).rejects.toThrow(/not a repository maintainer/);
    expect(client.labels.get(1)).not.toContain('contribution:approved');
    expect(
      [...client.comments.values()].some((comment) =>
        comment.body.includes('contribution-approval:v1'),
      ),
    ).toBe(false);
  });

  it('records an approval once and is idempotent', async () => {
    const { client, approvalComment, config } = setupApprovedIssue({
      dryRun: false,
    });
    const deps = { client, config, runner: new DryRunAgentRunner() };
    const first = await approveIssue(deps, 1, approvalComment.id);
    expect(first.recordedNow).toBe(true);
    expect(first.approvalCommentId).toBeDefined();
    const recordsAfterFirst = [...client.comments.values()].filter((comment) =>
      comment.body.includes('contribution-approval:v1'),
    ).length;
    const second = await approveIssue(deps, 1, approvalComment.id);
    const recordsAfterSecond = [...client.comments.values()].filter((comment) =>
      comment.body.includes('contribution-approval:v1'),
    ).length;
    expect(second.message).toMatch(/already recorded/);
    expect(second.recordedNow).toBe(false);
    expect(second.approvalCommentId).toBe(first.approvalCommentId);
    expect(recordsAfterFirst).toBe(recordsAfterSecond);
  });

  it('does not implement without an approval record from a trusted bot', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Fixes #1' });
    const fake = client.addComment(
      1,
      formatApprovalRecord(approvalRecord({ briefCommentId: 1 })),
      'random-user',
      'User',
    );
    await expect(
      implementIssue(
        {
          client,
          config: dryRunConfig({ allowImplementation: true }),
          runner: new DryRunAgentRunner(),
        },
        1,
        fake.id,
      ),
    ).rejects.toThrow(/not posted by a trusted automation bot/);
  });

  it('posts partial output on an implementation timeout with secrets redacted', async () => {
    const { client, recordComment } = setupRecordedApproval({
      allowImplementation: true,
    });
    const config = dryRunConfig({
      dryRun: false,
      allowImplementation: true,
      models: { implement: 'example/model' },
      token: 'test-token',
    });
    const runner = {
      run: async () => ({
        ok: false,
        output: 'progress\ntest-token',
        exitCode: null,
        error: 'agent timed out after 45 minutes (2700000ms)',
      }),
    };
    const result = await implementIssue(
      { client, config, runner },
      1,
      recordComment.id,
    );
    expect(result.ok).toBe(false);
    const body = client.postedComments.at(-1)?.body ?? '';
    expect(body).toContain('Implementation agent failed');
    expect(body).toContain('timed out after 45 minutes');
    expect(body).toContain('Partial agent output');
    expect(body).toContain('[redacted]');
    expect(body).not.toContain('test-token');
    expect(body).toContain('draft pull request');
  });

  it('dry-run implementation validates approval but creates no PR', async () => {
    const { client, recordComment, config } = setupRecordedApproval({
      allowImplementation: true,
    });
    const result = await implementIssue(
      { client, config, runner: new DryRunAgentRunner() },
      1,
      recordComment.id,
    );
    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/Dry-run/);
    expect(client.createdPulls).toHaveLength(0);
    expect(client.labels.get(1)).toContain('contribution:implementing');
  });

  it('rejects implementation when the brief changed after approval', async () => {
    const { client, recordComment, config, brief } = setupRecordedApproval({
      allowImplementation: true,
    });
    brief.body = briefBody().replace(
      'No known unknowns.',
      'Changed after approval.',
    );
    await expect(
      implementIssue(
        { client, config, runner: new DryRunAgentRunner() },
        1,
        recordComment.id,
      ),
    ).rejects.toThrow(/changed after approval/);
    expect(client.createdPulls).toHaveLength(0);
  });

  it('invalidates a recorded approval', async () => {
    const { client, config } = setupRecordedApproval();
    const result = await invalidateApproval(
      { client, config, runner: new DryRunAgentRunner() },
      1,
      'the brief changed',
    );
    expect(result.ok).toBe(true);
    expect(client.postedComments.at(-1)?.body).toContain(
      'Approval invalidated',
    );
    expect(client.labels.get(1)).toContain('contribution:ready-for-approval');
  });

  it('dry-run revision requires a maintainer and a linked approval', async () => {
    const { client, config } = setupRecordedApproval({
      allowRevision: true,
    });
    const pull = await client.createPullRequest({
      title: 'Fix mobile',
      head: 'agent/1',
      base: 'main',
      body: 'Fixes #1',
    });
    client.pulls.set(pull.number, {
      ...pull,
      head: { sha: 'head-sha', ref: 'agent/1' },
    });
    const result = await revisePullRequest(
      { client, config, runner: new DryRunAgentRunner() },
      pull.number,
      'maintainer',
    );
    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/Dry-run/);
    expect(client.postedComments.at(-1)?.body).toContain(
      '[dry-run] Revision agent',
    );
  });

  it('does not repeat the clarification limit notice', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    client.addComment(1, 'question', 'submitter', 'User');
    client.addComment(1, 'question', 'github-actions[bot]', 'Bot');
    client.addComment(1, 'question again', 'submitter', 'User');
    client.addComment(1, 'question again', 'github-actions[bot]', 'Bot');
    const config = dryRunConfig({
      limits: {
        maxClarifyRounds: 1,
        maxMaintainerClarifyRounds: 20,
        maxRevisionRounds: 1,
        maxRuntimeMinutes: 5,
      },
    });
    const deps = { client, config, runner: new DryRunAgentRunner() };
    const first = await clarifyIssue(deps, 1);
    expect(first.message).toMatch(/limit reached/);
    expect(client.postedComments).toHaveLength(1);
    expect(client.labels.get(1)).toContain('contribution:blocked');
    const second = await clarifyIssue(deps, 1);
    expect(second.message).toMatch(/blocked/);
    expect(client.postedComments).toHaveLength(1);
  });

  it('lets a maintainer continue after the guest limit', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    client.setPermission('maintainer', 'write');
    client.addComment(1, 'question', 'submitter', 'User');
    client.addComment(1, 'question', 'github-actions[bot]', 'Bot');
    client.addComment(1, 'question again', 'submitter', 'User');
    client.addComment(1, 'question again', 'github-actions[bot]', 'Bot');
    const config = dryRunConfig({
      limits: {
        maxClarifyRounds: 1,
        maxMaintainerClarifyRounds: 20,
        maxRevisionRounds: 1,
        maxRuntimeMinutes: 5,
      },
    });
    const deps = { client, config, runner: new DryRunAgentRunner() };
    await clarifyIssue(deps, 1);
    expect(client.labels.get(1)).toContain('contribution:blocked');

    client.addComment(1, 'A maintainer follow-up', 'maintainer', 'User');
    const result = await clarifyIssue(deps, 1, { login: 'maintainer' });
    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/Dry-run/);
    expect(client.labels.get(1)).toContain('contribution:clarifying');
    expect(client.labels.get(1)).not.toContain('contribution:blocked');
  });

  it('passes a maintainer event sender through to clarification', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    client.setPermission('maintainer', 'write');
    client.addComment(1, 'question', 'submitter', 'User');
    client.addComment(1, 'answer', 'github-actions[bot]', 'Bot');
    client.addComment(1, 'question again', 'submitter', 'User');
    client.addComment(1, 'answer again', 'github-actions[bot]', 'Bot');
    const maintainerComment = client.addComment(
      1,
      'Maintainer follow-up',
      'maintainer',
      'User',
    );
    const config = dryRunConfig({
      limits: {
        maxClarifyRounds: 1,
        maxMaintainerClarifyRounds: 20,
        maxRevisionRounds: 1,
        maxRuntimeMinutes: 5,
      },
    });
    const deps = { client, config, runner: new DryRunAgentRunner() };
    await clarifyIssue(deps, 1);
    expect(client.labels.get(1)).toContain('contribution:blocked');

    const result = await runEvent(deps, {
      eventName: 'issue_comment',
      action: 'created',
      sender: { login: 'maintainer', type: 'User' },
      issue: { number: 1 },
      comment: {
        id: maintainerComment.id,
        body: maintainerComment.body,
        user: maintainerComment.user,
      },
    });
    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/Dry-run/);
    expect(client.labels.get(1)).not.toContain('contribution:blocked');
  });

  it('does not charge maintainer replies against the guest limit', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    client.setPermission('maintainer', 'write');
    client.addComment(1, 'guest question', 'submitter', 'User');
    client.addComment(1, 'guest answer', 'github-actions[bot]', 'Bot');
    client.addComment(1, 'maintainer follow-up', 'maintainer', 'User');
    client.addComment(1, 'maintainer answer', 'github-actions[bot]', 'Bot');
    client.addComment(1, 'another guest question', 'submitter', 'User');
    const config = dryRunConfig({
      limits: {
        maxClarifyRounds: 2,
        maxMaintainerClarifyRounds: 20,
        maxRevisionRounds: 1,
        maxRuntimeMinutes: 5,
      },
    });
    const result = await clarifyIssue(
      { client, config, runner: new DryRunAgentRunner() },
      1,
      { login: 'submitter' },
    );
    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/Dry-run/);
    expect(client.labels.get(1)).not.toContain('contribution:blocked');
  });

  it('caps maintainer clarification rounds and does not repeat the notice', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    client.setPermission('maintainer', 'write');
    client.addComment(1, 'maintainer question', 'maintainer', 'User');
    client.addComment(1, 'answer', 'github-actions[bot]', 'Bot');
    client.addComment(1, 'another maintainer question', 'maintainer', 'User');
    const config = dryRunConfig({
      limits: {
        maxClarifyRounds: 3,
        maxMaintainerClarifyRounds: 1,
        maxRevisionRounds: 1,
        maxRuntimeMinutes: 5,
      },
    });
    const deps = { client, config, runner: new DryRunAgentRunner() };
    const first = await clarifyIssue(deps, 1, { login: 'maintainer' });
    expect(first.message).toMatch(/Maintainer clarification round limit/);
    expect(client.postedComments).toHaveLength(1);
    expect(client.labels.get(1)).toContain('contribution:blocked');

    client.addComment(1, 'one more maintainer question', 'maintainer', 'User');
    const second = await clarifyIssue(deps, 1, { login: 'maintainer' });
    expect(second.message).toMatch(/Maintainer clarification round limit/);
    expect(client.postedComments).toHaveLength(1);
  });

  it('lets a manual dispatch continue past the maintainer cap', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    client.setPermission('maintainer', 'write');
    client.addComment(1, 'maintainer question', 'maintainer', 'User');
    client.addComment(1, 'answer', 'github-actions[bot]', 'Bot');
    client.addComment(1, 'another maintainer question', 'maintainer', 'User');
    const config = dryRunConfig({
      limits: {
        maxClarifyRounds: 3,
        maxMaintainerClarifyRounds: 1,
        maxRevisionRounds: 1,
        maxRuntimeMinutes: 5,
      },
    });
    const result = await clarifyIssue(
      { client, config, runner: new DryRunAgentRunner() },
      1,
      { login: 'maintainer', manual: true },
    );
    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/Dry-run/);
    expect(client.labels.get(1)).toContain('contribution:clarifying');
  });

  it('routes events and ignores bot loops', async () => {
    const client = new FakeGitHubClient();
    client.setIssue({ number: 1, title: 'Issue', body: 'Body' });
    const config = dryRunConfig();
    const deps = { client, config, runner: new DryRunAgentRunner() };
    const result = await runEvent(deps, {
      eventName: 'issue_comment',
      action: 'created',
      sender: { login: 'github-actions[bot]', type: 'Bot' },
      issue: { number: 1 },
      comment: {
        id: 1,
        body: 'agent comment',
        user: { login: 'github-actions[bot]', type: 'Bot' },
      },
    });
    expect(result.action).toBe('ignore');
    expect(client.postedComments).toHaveLength(0);
  });
});
