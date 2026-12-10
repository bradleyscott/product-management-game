import type {
  ApprovalRecord,
  ContributionConfig,
  GitHubComment,
  GitHubPullRequest,
} from './types';
import {
  APPROVAL_MARKER,
  briefSnapshotFromComment,
  isBriefComment,
  validateBriefMarkdown,
} from './brief';
import {
  ApprovalError,
  formatApprovalRecord,
  parseApprovalCommand,
  parseApprovalRecord,
  verifyApproval,
} from './approval';
import { isMaintainerActor } from './permissions';
import { classifyEvent, type Route, type WebhookEvent } from './router';
import { LABELS } from './state';
import {
  buildClarificationPrompt,
  buildImplementationPrompt,
  buildRevisionPrompt,
  createNonce,
  extractBriefMarkdown,
  type AgentResult,
  type AgentRunner,
} from './agents';
import type { GitHubClient } from './github';
import {
  GitImplementationWorkspace,
  type ImplementationWorkspace,
  type WorkspaceVerification,
} from './publish';

export interface OrchestratorDeps {
  client: GitHubClient;
  config: ContributionConfig;
  runner: AgentRunner;
  cwd?: string;
  workspace?: ImplementationWorkspace;
}

export interface OperationResult {
  ok: boolean;
  action: string;
  message: string;
  approval?: ApprovalRecord;
  approvalCommentId?: number;
  recordedNow?: boolean;
  briefCommentId?: number;
  prNumber?: number;
}

function isTrustedBotComment(
  comment: GitHubComment,
  config: ContributionConfig,
): boolean {
  return (
    comment.user.type === 'Bot' &&
    config.trustedBots.includes(comment.user.login.toLowerCase())
  );
}

function latestBrief(
  comments: GitHubComment[],
  config: ContributionConfig,
): GitHubComment | undefined {
  return [...comments]
    .filter(
      (comment) =>
        isBriefComment(comment) && isTrustedBotComment(comment, config),
    )
    .sort((a, b) => a.id - b.id)
    .at(-1);
}

function latestApproval(
  comments: GitHubComment[],
  config: ContributionConfig,
): { record: ApprovalRecord; comment: GitHubComment } | undefined {
  for (const comment of [...comments].sort((a, b) => b.id - a.id)) {
    if (!isTrustedBotComment(comment, config)) continue;
    if (!comment.body.includes('<!-- contribution-approval:v1 -->')) continue;
    try {
      return { record: parseApprovalRecord(comment.body), comment };
    } catch {
      continue;
    }
  }
  return undefined;
}

function linkedIssueNumber(body: string | null): number | undefined {
  const match = body?.match(
    /(?:fix(?:e[sd])?|close[sd]?|resolve[sd]?)\s+#(\d+)/i,
  );
  return match ? Number.parseInt(match[1], 10) : undefined;
}

async function assertTrustedApproval(
  client: GitHubClient,
  config: ContributionConfig,
  record: ApprovalRecord,
  comment: GitHubComment,
): Promise<void> {
  if (!isTrustedBotComment(comment, config)) {
    throw new ApprovalError(
      'invalid-approval-record',
      'The approval record was not posted by a trusted automation bot.',
    );
  }
  const approvalComment = await client.getIssueComment(
    record.approvalCommentId,
  );
  if (approvalComment.user.type === 'Bot') {
    throw new ApprovalError(
      'invalid-approval-record',
      'The linked approval comment was posted by a bot.',
    );
  }
  if (approvalComment.user.login !== record.approvedBy) {
    throw new ApprovalError(
      'invalid-approval-record',
      'The linked approval comment author does not match the approval record.',
    );
  }
  if (approvalComment.updated_at !== approvalComment.created_at) {
    throw new ApprovalError(
      'invalid-approval-record',
      'The linked approval comment was edited after it was created.',
    );
  }
  if (!approvalComment.issue_url.endsWith(`/issues/${record.issueNumber}`)) {
    throw new ApprovalError(
      'invalid-approval-record',
      'The linked approval comment belongs to a different issue.',
    );
  }
  if (
    Date.parse(approvalComment.created_at) !== Date.parse(record.approvedAt)
  ) {
    throw new ApprovalError(
      'invalid-approval-record',
      'The linked approval comment timestamp does not match the approval record.',
    );
  }
  const parsed = parseApprovalCommand(approvalComment.body);
  if (parsed.target) {
    if (parsed.target.commentId !== record.briefCommentId) {
      throw new ApprovalError(
        'invalid-approval-record',
        'The linked approval comment names a different brief.',
      );
    }
    if (
      parsed.target.repository &&
      parsed.target.repository.toLowerCase() !== config.repo.toLowerCase()
    ) {
      throw new ApprovalError(
        'invalid-approval-record',
        'The linked approval comment names a different repository.',
      );
    }
    if (
      parsed.target.issueNumber !== undefined &&
      parsed.target.issueNumber !== record.issueNumber
    ) {
      throw new ApprovalError(
        'invalid-approval-record',
        'The linked approval comment names a different issue.',
      );
    }
  }
  const permission = await client.getCollaboratorPermission(record.approvedBy);
  if (!isMaintainerActor(record.approvedBy, permission, config.maintainers)) {
    throw new ApprovalError(
      'actor-not-maintainer',
      `@${record.approvedBy} is no longer a recognized maintainer.`,
    );
  }
}

async function postIfChanged(
  client: GitHubClient,
  issueNumber: number,
  body: string,
): Promise<void> {
  await client.createIssueComment(issueNumber, body);
}

async function applyPhaseLabel(
  client: GitHubClient,
  issueNumber: number,
  phase: keyof typeof LABELS,
): Promise<void> {
  for (const [name, label] of Object.entries(LABELS)) {
    if (name === phase) continue;
    try {
      await client.removeLabel(issueNumber, label);
    } catch {
      // An absent label is fine; removal is best-effort.
    }
  }
  await client.addLabels(issueNumber, [LABELS[phase]]);
}

function requireModel(
  config: ContributionConfig,
  role: 'clarify' | 'implement' | 'review',
): string | undefined {
  return config.models[role];
}

const MAX_FAILURE_OUTPUT = 4_000;
const SECRET_ENV_NAMES = ['GITHUB_TOKEN', 'GH_TOKEN', 'OPENCODE_API_KEY'];

function redactSecrets(text: string, config: ContributionConfig): string {
  const secrets = [
    config.token,
    ...SECRET_ENV_NAMES.map((name) => process.env[name]),
  ].filter(
    (value): value is string => typeof value === 'string' && value.length >= 8,
  );
  let redacted = text;
  for (const secret of new Set(secrets)) {
    redacted = redacted.split(secret).join('[redacted]');
  }
  return redacted;
}

const MAX_POSTED_OUTPUT = 60_000;

function truncatePostedOutput(text: string): string {
  return text.length <= MAX_POSTED_OUTPUT
    ? text
    : `${text.slice(0, MAX_POSTED_OUTPUT)}\n\n[output truncated]`;
}

function safeAgentOutput(text: string, config: ContributionConfig): string {
  return truncatePostedOutput(redactSecrets(text.trim(), config));
}

const AGENT_ENV_DENY = new Set([
  'GITHUB_TOKEN',
  'GH_TOKEN',
  'ACTIONS_ID_TOKEN_REQUEST_TOKEN',
  'ACTIONS_ID_TOKEN_REQUEST_URL',
  'GIT_ASKPASS',
  'SSH_AUTH_SOCK',
  'GIT_CONFIG_COUNT',
  'GIT_CONFIG_KEY_0',
  'GIT_CONFIG_VALUE_0',
]);

function agentEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const sanitized = { ...env };
  for (const name of AGENT_ENV_DENY) delete sanitized[name];
  return sanitized;
}

const clarifyAgentEnv = agentEnv;
const implementationAgentEnv = agentEnv;

export function implementationBranch(
  issueNumber: number,
  title: string,
): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `agent/${issueNumber}-${slug || 'issue'}`;
}

function committerIdentity(): { name: string; email: string } {
  const name =
    process.env.GIT_AUTHOR_NAME ??
    process.env.CONTRIBUTION_COMMITTER_NAME ??
    'table-stakes-implement[bot]';
  const email =
    process.env.GIT_AUTHOR_EMAIL ??
    process.env.CONTRIBUTION_COMMITTER_EMAIL ??
    'table-stakes-implement[bot]@users.noreply.github.com';
  return { name, email };
}

function agentFailureComment(input: {
  prefix: string;
  result: AgentResult;
  config: ContributionConfig;
  note?: string;
}): string {
  const output = redactSecrets(input.result.output.trim(), input.config);
  const tail =
    output.length > MAX_FAILURE_OUTPUT
      ? `…${output.slice(-MAX_FAILURE_OUTPUT)}`
      : output;
  const lines = [`${input.prefix}: ${input.result.error ?? 'unknown error'}`];
  if (tail) {
    lines.push('', 'Partial agent output:', '', '~~~text', tail, '~~~');
  }
  if (input.note) lines.push('', input.note);
  return lines.join('\n');
}

export async function clarifyIssue(
  deps: OrchestratorDeps,
  issueNumber: number,
): Promise<OperationResult> {
  const { client, config, runner } = deps;
  const issue = await client.getIssue(issueNumber);
  if (issue.state === 'closed') {
    return { ok: false, action: 'clarify', message: 'Issue is closed.' };
  }
  const pastClarification = [
    LABELS.approved,
    LABELS.implementing,
    LABELS['review-ready'],
    LABELS['changes-requested'],
    LABELS.merged,
  ];
  if (issue.labels.some((label) => pastClarification.includes(label))) {
    return {
      ok: true,
      action: 'clarify',
      message: 'Issue is past clarification; no clarification run.',
    };
  }
  const comments = await client.listIssueComments(issueNumber);
  const last = comments.at(-1);
  if (
    config.dryRun &&
    last &&
    isTrustedBotComment(last, config) &&
    last.body.startsWith('[dry-run] The clarification agent would run')
  ) {
    return {
      ok: true,
      action: 'clarify',
      message: 'Dry-run clarification already recorded.',
    };
  }
  const brief = latestBrief(comments, config);
  if (brief && last?.id === brief.id) {
    return {
      ok: true,
      action: 'clarify',
      message: 'Latest comment is already the brief; nothing to do.',
      briefCommentId: brief.id,
    };
  }
  if (issue.labels.includes(LABELS.blocked)) {
    return {
      ok: false,
      action: 'clarify',
      message: 'Issue is blocked and needs a maintainer.',
    };
  }
  const botComments = comments.filter((comment) => comment.user.type === 'Bot');
  if (botComments.length >= config.limits.maxClarifyRounds * 2) {
    await postIfChanged(
      client,
      issueNumber,
      'Clarification limit reached. A maintainer needs to review the latest brief or ask a focused follow-up.',
    );
    await applyPhaseLabel(client, issueNumber, 'blocked');
    return {
      ok: false,
      action: 'clarify',
      message: 'Clarification round limit reached.',
    };
  }

  const model = requireModel(config, 'clarify');
  const prompt = buildClarificationPrompt({
    issue,
    comments: comments.map(
      (comment) => `@${comment.user.login}: ${comment.body}`,
    ),
    maxQuestions: 3,
    nonce: createNonce(),
  });
  if (config.dryRun || !model) {
    await postIfChanged(
      client,
      issueNumber,
      '[dry-run] The clarification agent would run here. ' +
        'No brief was generated and no implementation was authorized. ' +
        'Set CONTRIBUTION_DRY_RUN=false and configure CONTRIBUTION_MODEL_CLARIFY to enable it.',
    );
    await applyPhaseLabel(client, issueNumber, 'clarifying');
    return {
      ok: true,
      action: 'clarify',
      message: 'Dry-run: clarification agent invocation skipped.',
    };
  }

  const result = await runner.run({
    role: 'clarify',
    model,
    prompt,
    cwd: deps.cwd ?? process.cwd(),
    env: clarifyAgentEnv(process.env),
    timeoutMs: config.limits.maxRuntimeMinutes * 60_000,
  });
  if (!result.ok) {
    await postIfChanged(
      client,
      issueNumber,
      agentFailureComment({
        prefix: 'Clarification agent failed',
        result,
        config,
        note: 'No brief was posted.',
      }),
    );
    return {
      ok: false,
      action: 'clarify',
      message: result.error ?? 'agent failed',
    };
  }

  const rawOutput = result.output.trim();
  if (rawOutput.length > MAX_POSTED_OUTPUT) {
    await postIfChanged(
      client,
      issueNumber,
      'The clarification agent returned too much text. No brief was posted; a maintainer should inspect the run.',
    );
    return {
      ok: false,
      action: 'clarify',
      message: 'Agent output exceeded the posting limit.',
    };
  }
  const output = safeAgentOutput(rawOutput, config);
  if (output.includes(APPROVAL_MARKER)) {
    await postIfChanged(
      client,
      issueNumber,
      'The clarification agent returned an unexpected approval marker. No brief was posted; a maintainer should inspect the run.',
    );
    return {
      ok: false,
      action: 'clarify',
      message: 'Agent output contained an approval marker.',
    };
  }
  const briefMarkdown = output.includes('<!-- contribution-brief:v1 -->')
    ? extractBriefMarkdown(output)
    : undefined;
  if (!briefMarkdown) {
    await postIfChanged(client, issueNumber, output);
    await applyPhaseLabel(client, issueNumber, 'clarifying');
    return {
      ok: true,
      action: 'clarify',
      message: 'Clarification questions posted.',
    };
  }
  const errors = validateBriefMarkdown(briefMarkdown);
  if (errors.length > 0) {
    await postIfChanged(
      client,
      issueNumber,
      `The draft brief is not ready for approval:\n\n- ${errors.join('\n- ')}`,
    );
    return { ok: false, action: 'clarify', message: errors.join('; ') };
  }
  const comment = await client.createIssueComment(issueNumber, briefMarkdown);
  await applyPhaseLabel(client, issueNumber, 'ready');
  return {
    ok: true,
    action: 'clarify',
    message: 'Implementation brief posted.',
    briefCommentId: comment.id,
  };
}

export async function approveIssue(
  deps: OrchestratorDeps,
  issueNumber: number,
  approvalCommentId: number,
): Promise<OperationResult> {
  const { client, config } = deps;
  const issue = await client.getIssue(issueNumber);
  const comments = await client.listIssueComments(issueNumber);
  const existing = latestApproval(comments, config);
  const approvalComment = await client.getIssueComment(approvalCommentId);
  const parsed = parseApprovalCommand(approvalComment.body);
  const briefComment = parsed.target
    ? await client.getIssueComment(parsed.target.commentId)
    : latestBrief(comments, config);
  if (!briefComment) {
    throw new ApprovalError(
      'brief-not-found',
      'Bare /approve needs an implementation brief on this issue. Ask the clarification agent for one, or name the brief comment explicitly.',
    );
  }
  const permission = await client.getCollaboratorPermission(
    approvalComment.user.login,
  );
  const baseSha = await client.getDefaultBranchSha();
  const record = verifyApproval({
    repository: config.repo,
    issueNumber,
    issueState: issue.state,
    approvalComment,
    briefComment,
    permission,
    maintainers: config.maintainers,
    trustedBots: config.trustedBots,
    baseSha,
  });
  if (
    existing &&
    existing.record.briefCommentId === record.briefCommentId &&
    existing.record.briefSha256 === record.briefSha256
  ) {
    try {
      await assertTrustedApproval(
        client,
        config,
        existing.record,
        existing.comment,
      );
      return {
        ok: true,
        action: 'approve',
        message: 'Approval already recorded.',
        approval: existing.record,
        approvalCommentId: existing.comment.id,
        recordedNow: false,
        briefCommentId: record.briefCommentId,
      };
    } catch (error) {
      if (!(error instanceof ApprovalError)) throw error;
      // A stale or forged record must not block a fresh maintainer approval.
    }
  }
  if (config.dryRun) {
    await postIfChanged(
      client,
      issueNumber,
      `[dry-run] Approval validated for brief #${record.briefCommentId} ` +
        `by @${record.approvedBy}. No approved label was applied and no implementation was dispatched.`,
    );
    return {
      ok: true,
      action: 'approve',
      message: 'Dry-run: approval validated but not recorded.',
      approval: record,
      recordedNow: false,
      briefCommentId: record.briefCommentId,
    };
  }
  const recordedComment = await client.createIssueComment(
    issueNumber,
    formatApprovalRecord(record),
  );
  await applyPhaseLabel(client, issueNumber, 'approved');
  return {
    ok: true,
    action: 'approve',
    message: 'Approval recorded. Starting the implementation job.',
    approval: record,
    approvalCommentId: recordedComment.id,
    recordedNow: true,
    briefCommentId: record.briefCommentId,
  };
}

export async function implementIssue(
  deps: OrchestratorDeps,
  issueNumber: number,
  approvalCommentId: number,
): Promise<OperationResult> {
  const { client, config, runner } = deps;
  const issue = await client.getIssue(issueNumber);
  const approvalComment = await client.getIssueComment(approvalCommentId);
  const record = parseApprovalRecord(approvalComment.body);
  if (record.issueNumber !== issueNumber) {
    throw new ApprovalError(
      'wrong-issue',
      `Approval record names issue #${record.issueNumber}, not #${issueNumber}.`,
    );
  }
  await assertTrustedApproval(client, config, record, approvalComment);
  const briefComment = await client.getIssueComment(record.briefCommentId);
  const brief = briefSnapshotFromComment(issueNumber, briefComment);
  if (brief.sha256 !== record.briefSha256) {
    throw new ApprovalError(
      'hash-mismatch',
      'The brief changed after approval. A maintainer must approve the current brief.',
    );
  }
  if (brief.updatedAt !== brief.createdAt) {
    throw new ApprovalError(
      'brief-edited',
      'The brief was edited after approval. A maintainer must approve the current brief.',
    );
  }
  if (Date.parse(brief.createdAt) > Date.parse(record.approvedAt)) {
    throw new ApprovalError(
      'brief-after-approval',
      'The brief was created after the approval record.',
    );
  }
  if (!config.allowImplementation) {
    throw new Error(
      'Implementation is disabled. Set CONTRIBUTION_ALLOW_IMPLEMENTATION=true only after sandbox tests pass.',
    );
  }
  const model = requireModel(config, 'implement');
  if (config.dryRun || !model) {
    await postIfChanged(
      client,
      issueNumber,
      `[dry-run] Approval #${approvalCommentId} is valid. ` +
        `The implementation agent would work from brief #${record.briefCommentId} at base ${record.baseSha}. ` +
        'No branch, commit, or pull request was created.',
    );
    await applyPhaseLabel(client, issueNumber, 'implementing');
    return {
      ok: true,
      action: 'implement',
      message: 'Dry-run: implementation agent invocation skipped.',
      approval: record,
      briefCommentId: record.briefCommentId,
    };
  }
  const workspace =
    deps.workspace ?? new GitImplementationWorkspace(deps.cwd ?? process.cwd());
  const branch = implementationBranch(issueNumber, issue.title);
  const committer = committerIdentity();
  try {
    await workspace.prepare({
      baseSha: record.baseSha,
      branch,
      committerName: committer.name,
      committerEmail: committer.email,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await postIfChanged(
      client,
      issueNumber,
      `Implementation did not start: ${message} No branch was pushed.`,
    );
    return { ok: false, action: 'implement', message };
  }

  const prompt = buildImplementationPrompt({
    issue,
    brief,
    approval: record,
    baseSha: record.baseSha,
    branch,
    nonce: createNonce(),
  });
  const result = await runner.run({
    role: 'implement',
    model,
    prompt,
    cwd: deps.cwd ?? process.cwd(),
    env: implementationAgentEnv(process.env),
    timeoutMs: config.limits.maxRuntimeMinutes * 60_000,
  });

  let verification: WorkspaceVerification | undefined;
  let pull: GitHubPullRequest | undefined;
  let publishError: string | undefined;
  let pushed = false;

  const publish = async (summary: string): Promise<boolean> => {
    try {
      const verified = await workspace.verify({
        baseSha: record.baseSha,
        branch,
      });
      await workspace.publish({
        branch,
        repo: config.repo,
        token: config.token,
      });
      pushed = true;
      const base = await client.getDefaultBranch();
      const created = await client.createPullRequest({
        title: `Implement #${issueNumber}: ${issue.title}`.slice(0, 200),
        head: branch,
        base,
        draft: true,
        body: [
          `Closes #${issueNumber}`,
          '',
          `- Approved brief: #${record.briefCommentId}`,
          `- Approval: #${record.approvalCommentId}`,
          `- Base commit: \`${record.baseSha}\``,
          `- Head commit: \`${verified.headSha}\``,
          `- Commits: ${verified.commitCount}`,
          '',
          '## Acceptance criteria',
          '',
          'The approved brief in the issue is the checklist.',
          '',
          '## Tests run',
          '',
          'The implementation agent ran the repository checks without a GitHub token.',
          'The required CI checks on this pull request are the authoritative result.',
          '',
          '## Agent summary',
          '',
          summary,
          '',
          'A maintainer must review and merge.',
        ].join('\n'),
      });
      verification = verified;
      pull = created;
      return true;
    } catch (error) {
      publishError = error instanceof Error ? error.message : String(error);
      return false;
    }
  };

  if (!result.ok) {
    const published = await publish('The implementation run did not finish.');
    const note = [
      published && pull
        ? `Partial work is on draft pull request ${pull.html_url}.`
        : 'No branch or pull request was published.',
      publishError ? `Publish error: ${publishError}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    await postIfChanged(
      client,
      issueNumber,
      agentFailureComment({
        prefix: 'Implementation agent failed',
        result,
        config,
        note,
      }),
    );
    return {
      ok: false,
      action: 'implement',
      message: result.error ?? 'agent failed',
      prNumber: pull?.number,
    };
  }

  const published = await publish(safeAgentOutput(result.output, config));
  if (!published || !pull || !verification) {
    await postIfChanged(
      client,
      issueNumber,
      pushed
        ? `Implementation finished and the branch was pushed, but the harness could not open a pull request: ${publishError ?? 'unknown error'}. Open or retry the pull request manually.`
        : `Implementation finished but the harness could not publish it: ${publishError ?? 'unknown error'}. No branch was pushed and no pull request was opened.`,
    );
    return {
      ok: false,
      action: 'implement',
      message: publishError ?? 'publish failed',
    };
  }

  await postIfChanged(
    client,
    issueNumber,
    [
      `Implementation run finished. Draft pull request: ${pull.html_url}`,
      '',
      `- Branch: \`${verification.branch}\``,
      `- Head commit: \`${verification.headSha}\``,
      `- Commits: ${verification.commitCount}`,
      `- Files changed: ${verification.changedFiles.length}`,
      '',
      'The required CI checks on the pull request are the authoritative result.',
      'A maintainer must review and merge.',
      '',
      safeAgentOutput(result.output, config),
    ].join('\n'),
  );
  await applyPhaseLabel(client, issueNumber, 'review-ready');
  return {
    ok: true,
    action: 'implement',
    message: 'Implementation agent finished.',
    approval: record,
    briefCommentId: record.briefCommentId,
    prNumber: pull.number,
  };
}

export async function revisePullRequest(
  deps: OrchestratorDeps,
  pullNumber: number,
  actorLogin: string,
  reviewId?: number,
): Promise<OperationResult> {
  const { client, config, runner } = deps;
  if (!config.allowRevision) {
    throw new Error(
      'Revision is disabled. Set CONTRIBUTION_ALLOW_REVISION=true after sandbox tests pass.',
    );
  }
  const permission = await client.getCollaboratorPermission(actorLogin);
  if (!isMaintainerActor(actorLogin, permission, config.maintainers)) {
    throw new ApprovalError(
      'actor-not-maintainer',
      `@${actorLogin} is not a maintainer; only maintainers can request revisions.`,
    );
  }
  const pullRequest = await client.getPullRequest(pullNumber);
  const issueNumber = linkedIssueNumber(pullRequest.body);
  if (!issueNumber) {
    throw new Error(
      'The pull request does not link an issue with Fixes/Closes/Resolves.',
    );
  }
  const issueComments = await client.listIssueComments(issueNumber);
  const approval = latestApproval(issueComments, config);
  if (!approval) {
    throw new Error('No approved brief is linked to this pull request.');
  }
  await assertTrustedApproval(
    client,
    config,
    approval.record,
    approval.comment,
  );
  const record = approval.record;
  const briefComment = await client.getIssueComment(record.briefCommentId);
  const brief = briefSnapshotFromComment(record.issueNumber, briefComment);
  if (brief.sha256 !== record.briefSha256) {
    throw new ApprovalError(
      'hash-mismatch',
      'The brief changed after approval. A maintainer must approve the current brief.',
    );
  }
  const diff = await client.getPullRequestDiff(pullNumber);
  const reviewComments = await client.listPullRequestReviewComments(pullNumber);
  const model = requireModel(config, 'review');
  if (config.dryRun || !model) {
    await postIfChanged(
      client,
      pullNumber,
      `[dry-run] Revision agent would read review ${reviewId ?? '(unspecified)'} ` +
        `for PR #${pullNumber} at head ${pullRequest.head.sha}. No branch was changed.`,
    );
    return {
      ok: true,
      action: 'revise',
      message: 'Dry-run: revision agent invocation skipped.',
      prNumber: pullNumber,
    };
  }
  const prompt = buildRevisionPrompt({
    pullRequest,
    brief,
    approval: record,
    diff,
    reviewComments,
    baseSha: pullRequest.base.sha,
    nonce: createNonce(),
  });
  const result = await runner.run({
    role: 'implement',
    model,
    prompt,
    cwd: deps.cwd ?? process.cwd(),
    env: process.env,
    timeoutMs: config.limits.maxRuntimeMinutes * 60_000,
  });
  if (!result.ok) {
    await postIfChanged(
      client,
      pullNumber,
      agentFailureComment({
        prefix: 'Revision agent failed',
        result,
        config,
        note:
          'Any commits pushed to the pull request branch before the timeout are preserved. ' +
          'Check the branch before re-running the revision job.',
      }),
    );
    return {
      ok: false,
      action: 'revise',
      message: result.error ?? 'agent failed',
    };
  }
  await postIfChanged(
    client,
    pullNumber,
    safeAgentOutput(result.output, config),
  );
  return {
    ok: true,
    action: 'revise',
    message: 'Revision agent finished.',
    prNumber: pullNumber,
  };
}

export async function invalidateApproval(
  deps: OrchestratorDeps,
  issueNumber: number,
  reason: string,
): Promise<OperationResult> {
  const { client, config } = deps;
  const record = latestApproval(
    await client.listIssueComments(issueNumber),
    config,
  );
  if (!record) {
    return {
      ok: true,
      action: 'invalidate',
      message: 'No approval record to invalidate.',
    };
  }
  await postIfChanged(
    client,
    issueNumber,
    `Approval invalidated: ${reason}. A maintainer must approve the current brief again.`,
  );
  await applyPhaseLabel(client, issueNumber, 'ready');
  return {
    ok: true,
    action: 'invalidate',
    message: 'Approval invalidated.',
    approval: record.record,
  };
}

export async function runEvent(
  deps: OrchestratorDeps,
  event: WebhookEvent,
): Promise<OperationResult> {
  const route: Route = classifyEvent(event, deps.config);
  switch (route.kind) {
    case 'clarify':
      if (!route.issueNumber) {
        return {
          ok: false,
          action: 'clarify',
          message: 'Missing issue number.',
        };
      }
      return await clarifyIssue(deps, route.issueNumber);
    case 'approve':
      if (!route.issueNumber || !route.commentId) {
        return {
          ok: false,
          action: 'approve',
          message: 'Missing approval comment.',
        };
      }
      return await approveIssue(deps, route.issueNumber, route.commentId);
    case 'implement':
      if (!route.issueNumber || !route.approvalCommentId) {
        return {
          ok: false,
          action: 'implement',
          message: 'Missing issue or approval comment.',
        };
      }
      return await implementIssue(
        deps,
        route.issueNumber,
        route.approvalCommentId,
      );
    case 'revise': {
      if (!route.prNumber) {
        return {
          ok: false,
          action: 'revise',
          message: 'Missing pull request.',
        };
      }
      const actor = event.sender?.login ?? event.review?.user.login ?? '';
      return await revisePullRequest(
        deps,
        route.prNumber,
        actor,
        route.reviewId,
      );
    }
    case 'invalidate':
      if (!route.issueNumber) {
        return {
          ok: false,
          action: 'invalidate',
          message: 'Missing issue number.',
        };
      }
      return await invalidateApproval(deps, route.issueNumber, route.reason);
    case 'ignore':
      return { ok: true, action: 'ignore', message: route.reason };
  }
}
