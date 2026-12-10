import type { ContributionConfig } from './types';
import { isBotActor } from './permissions';

export type RouteKind =
  'clarify' | 'approve' | 'implement' | 'revise' | 'invalidate' | 'ignore';

export interface Route {
  kind: RouteKind;
  reason: string;
  issueNumber?: number;
  prNumber?: number;
  commentId?: number;
  reviewId?: number;
  approvalCommentId?: number;
}

export interface WebhookEvent {
  eventName: string;
  action?: string;
  sender?: { login: string; type: string };
  repository?: { full_name: string };
  issue?: {
    number: number;
    state?: string;
    body?: string | null;
    labels?: Array<{ name: string }>;
    pull_request?: unknown;
    user?: { login: string; type: string };
  };
  comment?: {
    id: number;
    body: string;
    user: { login: string; type: string };
    created_at?: string;
    updated_at?: string;
  };
  review?: {
    id: number;
    state?: string;
    body?: string | null;
    user: { login: string; type: string };
  };
  pull_request?: {
    number: number;
    state?: string;
    merged?: boolean;
  };
  inputs?: Record<string, string | boolean | undefined>;
}

function issueIsPullRequest(event: WebhookEvent): boolean {
  return Boolean(event.issue?.pull_request) || Boolean(event.pull_request);
}

function numberFromInputs(
  event: WebhookEvent,
  key: string,
): number | undefined {
  const raw = event.inputs?.[key];
  const parsed =
    typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function classifyEvent(
  event: WebhookEvent,
  config: ContributionConfig,
): Route {
  if (event.sender && isBotActor(event.sender)) {
    return { kind: 'ignore', reason: 'sender is a bot' };
  }
  if (
    event.sender &&
    config.trustedBots.includes(event.sender.login.toLowerCase())
  ) {
    return { kind: 'ignore', reason: 'sender is a trusted agent bot' };
  }

  if (event.eventName === 'workflow_dispatch') {
    const action = String(event.inputs?.action ?? 'clarify');
    const issueNumber =
      numberFromInputs(event, 'issue_number') ?? event.issue?.number;
    const prNumber = numberFromInputs(event, 'pr_number');
    if (action === 'clarify' && issueNumber) {
      return { kind: 'clarify', reason: 'manual clarification', issueNumber };
    }
    if (action === 'approve' && issueNumber) {
      return {
        kind: 'approve',
        reason: 'manual approval validation',
        issueNumber,
        commentId: numberFromInputs(event, 'comment_id'),
      };
    }
    if (action === 'implement' && issueNumber) {
      return {
        kind: 'implement',
        reason: 'manual implementation dispatch',
        issueNumber,
        approvalCommentId: numberFromInputs(event, 'approval_comment_id'),
      };
    }
    if (action === 'revise' && prNumber) {
      return {
        kind: 'revise',
        reason: 'manual revision dispatch',
        prNumber,
        reviewId: numberFromInputs(event, 'review_id'),
      };
    }
    return { kind: 'ignore', reason: 'workflow_dispatch input is incomplete' };
  }

  if (event.eventName === 'issues') {
    if (!event.issue) return { kind: 'ignore', reason: 'missing issue' };
    if (event.action === 'opened') {
      return {
        kind: 'clarify',
        reason: 'issue opened',
        issueNumber: event.issue.number,
      };
    }
    if (event.action === 'edited') {
      const labels = event.issue.labels?.map((label) => label.name) ?? [];
      if (labels.includes('contribution:approved')) {
        return {
          kind: 'invalidate',
          reason: 'issue edited after approval',
          issueNumber: event.issue.number,
        };
      }
      return {
        kind: 'clarify',
        reason: 'issue edited',
        issueNumber: event.issue.number,
      };
    }
    if (event.action === 'labeled') {
      const labels = event.issue.labels?.map((label) => label.name) ?? [];
      if (labels.includes('contribution:clarify')) {
        return {
          kind: 'clarify',
          reason: 'clarification label applied',
          issueNumber: event.issue.number,
        };
      }
      return {
        kind: 'ignore',
        reason: 'label is not a clarification trigger',
      };
    }
    return {
      kind: 'ignore',
      reason: `issue action ${event.action ?? 'unknown'}`,
    };
  }

  if (event.eventName === 'issue_comment') {
    const issueNumber = event.issue?.number;
    const comment = event.comment;
    if (!issueNumber || !comment) {
      return { kind: 'ignore', reason: 'missing issue comment' };
    }
    if (issueIsPullRequest(event)) {
      if (/^\/(?:revise|implement)\b/i.test(comment.body.trim())) {
        return {
          kind: 'revise',
          reason: 'maintainer revision command on PR',
          prNumber: event.pull_request?.number ?? issueNumber,
          commentId: comment.id,
        };
      }
      return {
        kind: 'ignore',
        reason: 'PR conversation comment is not a revision command',
      };
    }
    if (event.action === 'created') {
      if (comment.body.trim().startsWith('/approve')) {
        return {
          kind: 'approve',
          reason: 'approval command',
          issueNumber,
          commentId: comment.id,
        };
      }
      return {
        kind: 'clarify',
        reason: 'issue comment',
        issueNumber,
        commentId: comment.id,
      };
    }
    if (event.action === 'edited' || event.action === 'deleted') {
      return {
        kind: 'invalidate',
        reason: `approval-sensitive comment ${event.action}`,
        issueNumber,
        commentId: comment.id,
      };
    }
    return {
      kind: 'ignore',
      reason: `issue comment action ${event.action ?? 'unknown'}`,
    };
  }

  if (event.eventName === 'pull_request_review') {
    if (event.action !== 'submitted' || !event.pull_request) {
      return { kind: 'ignore', reason: 'review is not a submitted review' };
    }
    if (event.review?.state === 'changes_requested') {
      return {
        kind: 'revise',
        reason: 'maintainer requested changes',
        prNumber: event.pull_request.number,
        reviewId: event.review.id,
      };
    }
    return { kind: 'ignore', reason: 'review state does not request changes' };
  }

  if (event.eventName === 'pull_request_review_comment') {
    if (event.action !== 'created' || !event.pull_request) {
      return { kind: 'ignore', reason: 'review comment is not new' };
    }
    return {
      kind: 'revise',
      reason: 'maintainer inline review comment',
      prNumber: event.pull_request.number,
      commentId: event.comment?.id,
    };
  }

  if (event.eventName === 'pull_request') {
    if (event.action === 'closed' && event.pull_request?.merged) {
      return {
        kind: 'ignore',
        reason: 'merged; no agent action',
        prNumber: event.pull_request.number,
      };
    }
    return {
      kind: 'ignore',
      reason: `pull request action ${event.action ?? 'unknown'}`,
    };
  }

  return { kind: 'ignore', reason: `unsupported event ${event.eventName}` };
}
