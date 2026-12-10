import type {
  ApprovalRecord,
  GitHubComment,
  GitHubIssue,
  GitHubPullRequest,
  Permission,
  ReviewComment,
} from './types';
import type { GitHubClient } from './github';
import type { WebhookEvent } from './router';

export class MockGitHubClient implements GitHubClient {
  private comments = new Map<number, GitHubComment>();
  private nextCommentId = 9000;
  private labels = new Set<string>();
  private permissions = new Map<string, Permission>();
  private pulls = new Map<number, GitHubPullRequest>();
  private issue: GitHubIssue | undefined;

  constructor(
    issue?: GitHubIssue,
    private readonly botLogin = 'github-actions[bot]',
  ) {
    this.issue = issue;
  }

  setPermission(login: string, permission: Permission): void {
    this.permissions.set(login, permission);
  }

  addComment(comment: GitHubComment): void {
    this.comments.set(comment.id, comment);
  }

  async getIssue(): Promise<GitHubIssue> {
    if (!this.issue) throw new Error('mock issue is not configured');
    return { ...this.issue, labels: [...this.labels] };
  }

  async listIssueComments(): Promise<GitHubComment[]> {
    return [...this.comments.values()];
  }

  async getIssueComment(commentId: number): Promise<GitHubComment> {
    const comment = this.comments.get(commentId);
    if (!comment) throw new Error(`mock comment ${commentId} not found`);
    return comment;
  }

  async createIssueComment(
    _issueNumber: number,
    body: string,
  ): Promise<GitHubComment> {
    const id = this.nextCommentId++;
    const comment: GitHubComment = {
      id,
      body,
      user: { login: this.botLogin, type: 'Bot' },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      html_url: `https://github.com/mock/mock/issues/1#issuecomment-${id}`,
      issue_url: 'https://api.github.com/repos/mock/mock/issues/1',
    };
    this.comments.set(id, comment);
    console.log(`[mock] comment on issue: ${body.slice(0, 160)}`);
    return comment;
  }

  async updateIssueComment(
    commentId: number,
    body: string,
  ): Promise<GitHubComment> {
    const comment = await this.getIssueComment(commentId);
    comment.body = body;
    return comment;
  }

  async addLabels(_issueNumber: number, labels: string[]): Promise<void> {
    for (const label of labels) this.labels.add(label);
    console.log(`[mock] add labels: ${labels.join(', ')}`);
  }

  async removeLabel(_issueNumber: number, label: string): Promise<void> {
    this.labels.delete(label);
  }

  async getCollaboratorPermission(login: string): Promise<Permission> {
    return this.permissions.get(login) ?? 'read';
  }

  async getDefaultBranch(): Promise<string> {
    return 'main';
  }

  async getDefaultBranchSha(): Promise<string> {
    return 'mock-base-sha';
  }

  async createPullRequest(input: {
    title: string;
    head: string;
    base: string;
    body: string;
    draft?: boolean;
  }): Promise<GitHubPullRequest> {
    const number = this.pulls.size + 1;
    const pull: GitHubPullRequest = {
      number,
      title: input.title,
      body: input.body,
      state: 'open',
      merged: false,
      draft: input.draft ?? false,
      user: { login: this.botLogin, type: 'Bot' },
      head: { sha: 'mock-head-sha', ref: input.head },
      base: { sha: 'mock-base-sha', ref: input.base },
      html_url: `https://github.com/mock/mock/pull/${number}`,
    };
    this.pulls.set(number, pull);
    console.log(`[mock] create pull request: ${input.title}`);
    return pull;
  }

  async getPullRequest(pullNumber: number): Promise<GitHubPullRequest> {
    const pull = this.pulls.get(pullNumber);
    if (!pull) throw new Error(`mock pull ${pullNumber} not found`);
    return pull;
  }

  async getPullRequestDiff(): Promise<string> {
    return 'diff --git a/example b/example\n';
  }

  async listPullRequestReviewComments(): Promise<ReviewComment[]> {
    return [];
  }

  async createPullRequestReview(
    _pullNumber: number,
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
    console.log(`[mock] review ${input.event}: ${input.body.slice(0, 160)}`);
  }

  static fromEvent(event: WebhookEvent): MockGitHubClient {
    const issue = event.issue
      ? {
          number: event.issue.number,
          title: `Issue ${event.issue.number}`,
          body: event.issue.body ?? '',
          state: (event.issue.state === 'closed' ? 'closed' : 'open') as
            'open' | 'closed',
          labels: event.issue.labels?.map((label) => label.name) ?? [],
          user: event.issue.user ?? { login: 'submitter', type: 'User' },
          html_url: `https://github.com/mock/mock/issues/${event.issue.number}`,
        }
      : undefined;
    const client = new MockGitHubClient(issue);
    client.setPermission('maintainer', 'write');
    if (event.sender) client.setPermission(event.sender.login, 'read');
    if (event.comment) {
      client.addComment({
        id: event.comment.id,
        body: event.comment.body,
        user: event.comment.user,
        created_at: event.comment.created_at ?? new Date().toISOString(),
        updated_at: event.comment.updated_at ?? new Date().toISOString(),
        html_url: `https://github.com/mock/mock/issues/${event.issue?.number ?? 1}#issuecomment-${event.comment.id}`,
        issue_url: `https://api.github.com/repos/mock/mock/issues/${event.issue?.number ?? 1}`,
      });
    }
    return client;
  }
}

export function approvalRecordForMock(): ApprovalRecord {
  return {
    issueNumber: 1,
    briefCommentId: 1,
    briefSha256: '0'.repeat(64),
    approvedBy: 'maintainer',
    approvedAt: new Date().toISOString(),
    baseSha: 'mock-base-sha',
    approvalCommentId: 1,
  };
}
