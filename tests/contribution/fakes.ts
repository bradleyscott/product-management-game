import type {
  GitHubComment,
  GitHubIssue,
  GitHubPullRequest,
  Permission,
  ReviewComment,
} from '../../scripts/contribution/types';
import type { GitHubClient } from '../../scripts/contribution/github';
import type {
  ImplementationWorkspace,
  WorkspaceVerification,
} from '../../scripts/contribution/publish';

export class FakeWorkspace implements ImplementationWorkspace {
  prepared = false;
  published = false;
  prepareInput:
    | {
        baseSha: string;
        branch: string;
        committerName: string;
        committerEmail: string;
      }
    | undefined;
  publishInput: { branch: string; repo: string; token: string } | undefined;
  prepareError: Error | undefined;
  verifyError: Error | undefined;
  publishError: Error | undefined;
  verification: WorkspaceVerification = {
    branch: 'agent/1-issue',
    baseSha: 'base-sha',
    headSha: 'head-sha',
    commitCount: 1,
    changedFiles: ['src/example.ts'],
  };

  async prepare(input: {
    baseSha: string;
    branch: string;
    committerName: string;
    committerEmail: string;
  }): Promise<void> {
    if (this.prepareError) throw this.prepareError;
    this.prepared = true;
    this.prepareInput = input;
  }

  async verify(input: {
    baseSha: string;
    branch: string;
  }): Promise<WorkspaceVerification> {
    if (this.verifyError) throw this.verifyError;
    return {
      ...this.verification,
      branch: input.branch,
      baseSha: input.baseSha,
    };
  }

  async publish(input: {
    branch: string;
    repo: string;
    token: string;
  }): Promise<void> {
    if (this.publishError) throw this.publishError;
    this.published = true;
    this.publishInput = input;
  }
}

export class FakeGitHubClient implements GitHubClient {
  issues = new Map<number, GitHubIssue>();
  comments = new Map<number, GitHubComment>();
  permissions = new Map<string, Permission>();
  pulls = new Map<number, GitHubPullRequest>();
  diffs = new Map<number, string>();
  reviews = new Map<number, ReviewComment[]>();
  labels = new Map<number, string[]>();
  defaultSha = 'base-sha';
  defaultBranch = 'main';
  nextCommentId = 1000;
  postedComments: Array<{ issueNumber: number; body: string }> = [];
  createdPulls: Array<Record<string, unknown>> = [];

  constructor(public botLogin = 'github-actions[bot]') {}

  setIssue(issue: Partial<GitHubIssue> & { number: number }): GitHubIssue {
    const value: GitHubIssue = {
      number: issue.number,
      title: issue.title ?? `Issue ${issue.number}`,
      body: issue.body ?? 'A problem',
      state: issue.state ?? 'open',
      labels: issue.labels ?? [],
      user: issue.user ?? { login: 'submitter', type: 'User' },
      html_url:
        issue.html_url ?? `https://github.com/o/r/issues/${issue.number}`,
    };
    this.issues.set(issue.number, value);
    this.labels.set(issue.number, [...value.labels]);
    return value;
  }

  setPermission(login: string, permission: Permission): void {
    this.permissions.set(login, permission);
  }

  addComment(
    issueNumber: number,
    body: string,
    author = 'submitter',
    type = 'User',
    overrides: Partial<GitHubComment> = {},
  ): GitHubComment {
    const id = this.nextCommentId++;
    const comment: GitHubComment = {
      id,
      body,
      user: { login: author, type },
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      html_url: `https://github.com/o/r/issues/${issueNumber}#issuecomment-${id}`,
      issue_url: `https://api.github.com/repos/o/r/issues/${issueNumber}`,
      ...overrides,
    };
    this.comments.set(id, comment);
    return comment;
  }

  async getIssue(issueNumber: number): Promise<GitHubIssue> {
    const issue = this.issues.get(issueNumber);
    if (!issue) throw new Error(`missing issue ${issueNumber}`);
    return { ...issue, labels: this.labels.get(issueNumber) ?? issue.labels };
  }

  async listIssueComments(issueNumber: number): Promise<GitHubComment[]> {
    return [...this.comments.values()].filter((comment) =>
      comment.issue_url.endsWith(`/issues/${issueNumber}`),
    );
  }

  async getIssueComment(commentId: number): Promise<GitHubComment> {
    const comment = this.comments.get(commentId);
    if (!comment) throw new Error(`missing comment ${commentId}`);
    return comment;
  }

  async createIssueComment(
    issueNumber: number,
    body: string,
  ): Promise<GitHubComment> {
    this.postedComments.push({ issueNumber, body });
    return this.addComment(issueNumber, body, this.botLogin, 'Bot');
  }

  async updateIssueComment(
    commentId: number,
    body: string,
  ): Promise<GitHubComment> {
    const comment = await this.getIssueComment(commentId);
    comment.body = body;
    comment.updated_at = '2026-01-01T00:00:01Z';
    this.comments.set(commentId, comment);
    return comment;
  }

  async addLabels(issueNumber: number, labels: string[]): Promise<void> {
    const current = new Set(this.labels.get(issueNumber) ?? []);
    for (const label of labels) current.add(label);
    this.labels.set(issueNumber, [...current]);
  }

  async removeLabel(issueNumber: number, label: string): Promise<void> {
    const current = new Set(this.labels.get(issueNumber) ?? []);
    current.delete(label);
    this.labels.set(issueNumber, [...current]);
  }

  async getCollaboratorPermission(login: string): Promise<Permission> {
    return this.permissions.get(login) ?? 'read';
  }

  async getDefaultBranch(): Promise<string> {
    return this.defaultBranch;
  }

  async getDefaultBranchSha(): Promise<string> {
    return this.defaultSha;
  }

  async createPullRequest(input: {
    title: string;
    head: string;
    base: string;
    body: string;
    draft?: boolean;
  }): Promise<GitHubPullRequest> {
    this.createdPulls.push(input);
    const number = this.pulls.size + 1;
    const pull: GitHubPullRequest = {
      number,
      title: input.title,
      body: input.body,
      state: 'open',
      merged: false,
      draft: input.draft ?? false,
      user: { login: this.botLogin, type: 'Bot' },
      head: { sha: 'head-sha', ref: input.head },
      base: { sha: this.defaultSha, ref: input.base },
      html_url: `https://github.com/o/r/pull/${number}`,
    };
    this.pulls.set(number, pull);
    return pull;
  }

  async getPullRequest(pullNumber: number): Promise<GitHubPullRequest> {
    const pull = this.pulls.get(pullNumber);
    if (!pull) throw new Error(`missing pull ${pullNumber}`);
    return pull;
  }

  async getPullRequestDiff(pullNumber: number): Promise<string> {
    return this.diffs.get(pullNumber) ?? '';
  }

  async listPullRequestReviewComments(
    pullNumber: number,
  ): Promise<ReviewComment[]> {
    return this.reviews.get(pullNumber) ?? [];
  }

  async createPullRequestReview(
    pullNumber: number,
    input: {
      commitId: string;
      body: string;
      event: 'COMMENT' | 'REQUEST_CHANGES' | 'APPROVE';
      comments?: Array<{
        path: string;
        line: number;
        side: 'RIGHT';
        body: string;
      }>;
    },
  ): Promise<void> {
    const existing = this.reviews.get(pullNumber) ?? [];
    const additions = (input.comments ?? []).map((comment, index) => ({
      id: index + 1,
      body: comment.body,
      path: comment.path,
      line: comment.line,
      user: { login: this.botLogin, type: 'Bot' },
      created_at: '2026-01-01T00:00:00Z',
    }));
    this.reviews.set(pullNumber, [...existing, ...additions]);
  }
}
