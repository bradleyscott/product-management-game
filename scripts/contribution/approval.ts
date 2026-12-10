import type { ApprovalRecord, GitHubComment, Permission } from './types';
import { APPROVAL_MARKER, hashBrief, validateBriefMarkdown } from './brief';

export { APPROVAL_MARKER };
export const APPROVAL_COMMAND = '/approve';

export type ApprovalErrorCode =
  | 'missing-command'
  | 'invalid-target'
  | 'wrong-repository'
  | 'wrong-issue'
  | 'actor-not-maintainer'
  | 'actor-is-bot'
  | 'issue-closed'
  | 'brief-not-found'
  | 'brief-author-untrusted'
  | 'brief-invalid'
  | 'brief-edited'
  | 'brief-after-approval'
  | 'hash-mismatch'
  | 'missing-base'
  | 'invalid-approval-record';

export class ApprovalError extends Error {
  constructor(
    readonly code: ApprovalErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApprovalError';
  }
}

export interface ApprovalTarget {
  commentId: number;
  repository?: string;
  issueNumber?: number;
}

export interface ParsedApproval {
  /** Omitted for a bare `/approve`, which approves the latest brief. */
  target?: ApprovalTarget;
  raw: string;
}

export function parseApprovalCommand(body: string): ParsedApproval {
  const trimmed = body.trim();
  if (!trimmed.startsWith(APPROVAL_COMMAND)) {
    throw new ApprovalError(
      'missing-command',
      'Comment is not an approval command.',
    );
  }
  const remainder = trimmed.slice(APPROVAL_COMMAND.length).trim();
  if (!remainder) {
    return { raw: '' };
  }
  const tokens = remainder.split(/\s+/);
  if (tokens.length !== 1) {
    throw new ApprovalError(
      'invalid-target',
      'Approval must contain at most one brief comment ID or URL.',
    );
  }
  const token = tokens[0];

  if (/^https?:\/\//i.test(token)) {
    let url: URL;
    try {
      url = new URL(token);
    } catch {
      throw new ApprovalError('invalid-target', 'Approval URL is malformed.');
    }
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length < 4 || !/^\d+$/.test(parts[3])) {
      throw new ApprovalError(
        'invalid-target',
        'Approval URL must point at an issue or pull request comment.',
      );
    }
    const match = url.hash.match(/^#issuecomment-(\d+)$/);
    if (!match) {
      throw new ApprovalError(
        'invalid-target',
        'Approval URL must end with #issuecomment-<id>.',
      );
    }
    return {
      target: {
        commentId: Number.parseInt(match[1], 10),
        repository: `${parts[0]}/${parts[1]}`,
        issueNumber: Number.parseInt(parts[3], 10),
      },
      raw: token,
    };
  }

  const match = token.match(/^(?:#?issuecomment-|#?comment-)?(\d+)$/i);
  if (!match) {
    throw new ApprovalError(
      'invalid-target',
      'Approval target must be a comment ID or a full GitHub comment URL.',
    );
  }
  return {
    target: { commentId: Number.parseInt(match[1], 10) },
    raw: token,
  };
}

export interface VerifyApprovalInput {
  repository: string;
  issueNumber: number;
  issueState: 'open' | 'closed';
  approvalComment: GitHubComment;
  briefComment: GitHubComment;
  permission: Permission;
  maintainers: string[];
  trustedBots: string[];
  baseSha: string;
  expectedBriefSha256?: string;
  now?: Date;
}

function parseTime(value: string, label: string): number {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    throw new ApprovalError(
      'invalid-approval-record',
      `Invalid ${label} timestamp.`,
    );
  }
  return parsed;
}

function isMaintainer(
  login: string,
  permission: Permission,
  maintainers: string[],
): boolean {
  if (['admin', 'maintain', 'write'].includes(permission)) return true;
  return maintainers.includes(login.toLowerCase());
}

export function verifyApproval(input: VerifyApprovalInput): ApprovalRecord {
  const approval = input.approvalComment;
  if (approval.user.type === 'Bot') {
    throw new ApprovalError(
      'actor-is-bot',
      'Bots cannot approve implementation.',
    );
  }
  if (!isMaintainer(approval.user.login, input.permission, input.maintainers)) {
    throw new ApprovalError(
      'actor-not-maintainer',
      `@${approval.user.login} is not a repository maintainer.`,
    );
  }
  if (input.issueState !== 'open') {
    throw new ApprovalError('issue-closed', 'The issue is not open.');
  }
  if (!approval.issue_url.endsWith(`/issues/${input.issueNumber}`)) {
    throw new ApprovalError(
      'wrong-issue',
      'The approval comment does not belong to the approved issue.',
    );
  }
  if (!input.baseSha) {
    throw new ApprovalError(
      'missing-base',
      'The approved base SHA is missing.',
    );
  }

  const parsed = parseApprovalCommand(approval.body);
  if (parsed.target) {
    if (
      parsed.target.repository &&
      parsed.target.repository.toLowerCase() !== input.repository.toLowerCase()
    ) {
      throw new ApprovalError(
        'wrong-repository',
        `Approval points at ${parsed.target.repository}, not ${input.repository}.`,
      );
    }
    if (
      parsed.target.issueNumber !== undefined &&
      parsed.target.issueNumber !== input.issueNumber
    ) {
      throw new ApprovalError(
        'wrong-issue',
        `Approval points at issue #${parsed.target.issueNumber}, not #${input.issueNumber}.`,
      );
    }
    if (parsed.target.commentId !== input.briefComment.id) {
      throw new ApprovalError(
        'brief-not-found',
        `Approval names comment #${parsed.target.commentId}, but the brief is #${input.briefComment.id}.`,
      );
    }
  }

  const trusted = input.trustedBots.map((bot) => bot.toLowerCase());
  if (!trusted.includes(input.briefComment.user.login.toLowerCase())) {
    throw new ApprovalError(
      'brief-author-untrusted',
      `Brief author @${input.briefComment.user.login} is not a trusted bot.`,
    );
  }

  const briefErrors = validateBriefMarkdown(input.briefComment.body);
  if (briefErrors.length > 0) {
    throw new ApprovalError(
      'brief-invalid',
      `Brief is not implementation-ready: ${briefErrors.join('; ')}`,
    );
  }

  const createdAt = parseTime(
    input.briefComment.created_at,
    'brief created_at',
  );
  const updatedAt = parseTime(
    input.briefComment.updated_at,
    'brief updated_at',
  );
  const approvedAt = parseTime(approval.created_at, 'approval created_at');
  if (updatedAt !== createdAt) {
    throw new ApprovalError(
      'brief-edited',
      'The brief was edited after it was created. Ask for a fresh brief and approve that.',
    );
  }
  if (createdAt > approvedAt || updatedAt > approvedAt) {
    throw new ApprovalError(
      'brief-after-approval',
      'The brief was created or modified after the approval comment.',
    );
  }

  const expectedHash = hashBrief(input.briefComment.body);
  if (
    input.expectedBriefSha256 !== undefined &&
    input.expectedBriefSha256 !== expectedHash
  ) {
    throw new ApprovalError(
      'hash-mismatch',
      'Brief hash does not match the approved snapshot.',
    );
  }

  return {
    issueNumber: input.issueNumber,
    briefCommentId: input.briefComment.id,
    briefSha256: expectedHash,
    approvedBy: approval.user.login,
    approvedAt: approval.created_at,
    baseSha: input.baseSha,
    approvalCommentId: approval.id,
  };
}

export function formatApprovalRecord(record: ApprovalRecord): string {
  return [
    APPROVAL_MARKER,
    '## Implementation approved',
    '',
    `Approved by @${record.approvedBy} for issue #${record.issueNumber}.`,
    '',
    `- Brief comment: #${record.briefCommentId}`,
    `- Brief SHA-256: \`${record.briefSha256}\``,
    `- Approval comment: #${record.approvalCommentId}`,
    `- Base commit: \`${record.baseSha}\``,
    '',
    'This approval authorizes implementation of this brief only. It does not',
    'authorize a merge. A maintainer must review and merge the pull request.',
    '',
    '```json',
    JSON.stringify(record, null, 2),
    '```',
    '',
  ].join('\n');
}

export function parseApprovalRecord(body: string): ApprovalRecord {
  if (!body.includes(APPROVAL_MARKER)) {
    throw new ApprovalError(
      'invalid-approval-record',
      'Approval record marker is missing.',
    );
  }
  const match = body.match(/```json\n([\s\S]*?)\n```/);
  if (!match) {
    throw new ApprovalError(
      'invalid-approval-record',
      'Approval record JSON block is missing.',
    );
  }
  let value: unknown;
  try {
    value = JSON.parse(match[1]);
  } catch {
    throw new ApprovalError(
      'invalid-approval-record',
      'Approval record JSON is malformed.',
    );
  }
  if (typeof value !== 'object' || value === null) {
    throw new ApprovalError(
      'invalid-approval-record',
      'Approval record must be an object.',
    );
  }
  const record = value as Record<string, unknown>;
  const fields: Array<keyof ApprovalRecord> = [
    'issueNumber',
    'briefCommentId',
    'briefSha256',
    'approvedBy',
    'approvedAt',
    'baseSha',
    'approvalCommentId',
  ];
  for (const field of fields) {
    if (record[field] === undefined || record[field] === null) {
      throw new ApprovalError(
        'invalid-approval-record',
        `Approval record is missing ${field}.`,
      );
    }
  }
  if (
    typeof record.issueNumber !== 'number' ||
    typeof record.briefCommentId !== 'number' ||
    typeof record.approvalCommentId !== 'number' ||
    typeof record.briefSha256 !== 'string' ||
    typeof record.approvedBy !== 'string' ||
    typeof record.approvedAt !== 'string' ||
    typeof record.baseSha !== 'string'
  ) {
    throw new ApprovalError(
      'invalid-approval-record',
      'Approval record fields have invalid types.',
    );
  }
  return record as unknown as ApprovalRecord;
}
