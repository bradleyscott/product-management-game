export type ContributionRole = 'clarify' | 'implement' | 'review';

export type Permission =
  'admin' | 'maintain' | 'write' | 'triage' | 'read' | 'none';

export type ContributionPhase =
  | 'idle'
  | 'clarifying'
  | 'ready'
  | 'approved'
  | 'implementing'
  | 'review-ready'
  | 'changes-requested'
  | 'merged'
  | 'blocked';

export interface IssueRef {
  owner: string;
  repo: string;
  number: number;
}

export interface GitHubIssue {
  number: number;
  title: string;
  body: string | null;
  state: 'open' | 'closed';
  labels: string[];
  user: { login: string; type: string };
  html_url: string;
}

export interface GitHubComment {
  id: number;
  body: string;
  user: { login: string; type: string };
  created_at: string;
  updated_at: string;
  html_url: string;
  issue_url: string;
}

export interface GitHubPullRequest {
  number: number;
  title: string;
  body: string | null;
  state: 'open' | 'closed';
  merged: boolean;
  draft: boolean;
  user: { login: string; type: string };
  head: { sha: string; ref: string };
  base: { sha: string; ref: string };
  html_url: string;
  changed_files?: number;
  additions?: number;
  deletions?: number;
}

export interface ReviewComment {
  id: number;
  body: string;
  path: string;
  line: number | null;
  user: { login: string; type: string };
  created_at: string;
}

export interface BriefSnapshot {
  issueNumber: number;
  commentId: number;
  authorLogin: string;
  body: string;
  sha256: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRecord {
  issueNumber: number;
  briefCommentId: number;
  briefSha256: string;
  approvedBy: string;
  approvedAt: string;
  baseSha: string;
}

export interface ContributionState {
  issueNumber: number;
  phase: ContributionPhase;
  briefCommentId?: number;
  briefSha256?: string;
  approvalCommentId?: number;
  prNumber?: number;
  updatedAt: string;
}

export type StateEvent =
  | { type: 'issue-opened'; at: string }
  | { type: 'brief-ready'; commentId: number; sha256: string; at: string }
  | {
      type: 'approval-valid';
      briefCommentId: number;
      briefSha256: string;
      approvalCommentId: number;
      at: string;
    }
  | { type: 'implementation-started'; at: string }
  | { type: 'pr-opened'; prNumber: number; at: string }
  | { type: 'changes-requested'; at: string }
  | { type: 'revision-started'; at: string }
  | { type: 'merged'; at: string }
  | { type: 'approval-invalidated'; at: string }
  | { type: 'blocked'; at: string };

export type ProposedAction =
  | { type: 'comment'; body: string }
  | { type: 'label'; add?: string[]; remove?: string[] }
  | {
      type: 'dispatch-implementation';
      issueNumber: number;
      approvalCommentId: number;
    }
  | { type: 'noop'; reason: string };

export interface TransitionResult {
  state: ContributionState;
  actions: ProposedAction[];
  error?: string;
}

export interface ContributionConfig {
  enabled: boolean;
  dryRun: boolean;
  allowImplementation: boolean;
  allowRevision: boolean;
  maintainers: string[];
  trustedBots: string[];
  models: {
    clarify?: string;
    implement?: string;
    review?: string;
  };
  limits: {
    maxClarifyRounds: number;
    maxMaintainerClarifyRounds: number;
    maxRevisionRounds: number;
    maxRuntimeMinutes: number;
  };
  repo: string;
  token: string;
}
