import type {
  ContributionConfig,
  GitHubComment,
  GitHubIssue,
  GitHubPullRequest,
  Permission,
  ReviewComment,
} from './types';

export interface GitHubClient {
  getIssue(issueNumber: number): Promise<GitHubIssue>;
  listIssueComments(issueNumber: number): Promise<GitHubComment[]>;
  getIssueComment(commentId: number): Promise<GitHubComment>;
  createIssueComment(issueNumber: number, body: string): Promise<GitHubComment>;
  updateIssueComment(commentId: number, body: string): Promise<GitHubComment>;
  addLabels(issueNumber: number, labels: string[]): Promise<void>;
  removeLabel(issueNumber: number, label: string): Promise<void>;
  getCollaboratorPermission(login: string): Promise<Permission>;
  getDefaultBranch(): Promise<string>;
  getDefaultBranchSha(): Promise<string>;
  createPullRequest(input: {
    title: string;
    head: string;
    base: string;
    body: string;
    draft?: boolean;
  }): Promise<GitHubPullRequest>;
  getPullRequest(pullNumber: number): Promise<GitHubPullRequest>;
  getPullRequestDiff(pullNumber: number): Promise<string>;
  listPullRequestReviewComments(pullNumber: number): Promise<ReviewComment[]>;
  createPullRequestReview(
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
  ): Promise<void>;
}

type FetchLike = typeof fetch;

function splitRepo(repo: string): { owner: string; name: string } {
  const [owner, name] = repo.split('/');
  if (!owner || !name) {
    throw new Error(`Invalid repository "${repo}". Expected owner/name.`);
  }
  return { owner, name };
}

export class RestGitHubClient implements GitHubClient {
  private readonly owner: string;
  private readonly name: string;
  private readonly baseUrl: string;

  constructor(
    private readonly config: ContributionConfig,
    private readonly fetchImpl: FetchLike = fetch,
  ) {
    const { owner, name } = splitRepo(config.repo);
    this.owner = owner;
    this.name = name;
    this.baseUrl = process.env.GITHUB_API_URL ?? 'https://api.github.com';
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    accept = 'application/vnd.github+json',
  ): Promise<T> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Accept: accept,
        Authorization: `Bearer ${this.config.token}`,
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `GitHub API ${method} ${path} failed with ${response.status}: ${text.slice(0, 300)}`,
      );
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  private repoPath(): string {
    return `/repos/${this.owner}/${this.name}`;
  }

  async getIssue(issueNumber: number): Promise<GitHubIssue> {
    const raw = await this.request<Record<string, unknown>>(
      'GET',
      `${this.repoPath()}/issues/${issueNumber}`,
    );
    return {
      number: Number(raw.number),
      title: String(raw.title ?? ''),
      body: typeof raw.body === 'string' ? raw.body : null,
      state: raw.state === 'closed' ? 'closed' : 'open',
      labels: Array.isArray(raw.labels)
        ? raw.labels.map((label) =>
            typeof label === 'string'
              ? label
              : String((label as Record<string, unknown>).name ?? ''),
          )
        : [],
      user: {
        login: String(
          (raw.user as Record<string, unknown> | undefined)?.login ?? '',
        ),
        type: String(
          (raw.user as Record<string, unknown> | undefined)?.type ?? 'User',
        ),
      },
      html_url: String(raw.html_url ?? ''),
    };
  }

  async listIssueComments(issueNumber: number): Promise<GitHubComment[]> {
    const raw = await this.request<Array<Record<string, unknown>>>(
      'GET',
      `${this.repoPath()}/issues/${issueNumber}/comments?per_page=100`,
    );
    return raw.map((comment) => this.commentFromRaw(comment));
  }

  async getIssueComment(commentId: number): Promise<GitHubComment> {
    const raw = await this.request<Record<string, unknown>>(
      'GET',
      `${this.repoPath()}/issues/comments/${commentId}`,
    );
    return this.commentFromRaw(raw);
  }

  async createIssueComment(
    issueNumber: number,
    body: string,
  ): Promise<GitHubComment> {
    const raw = await this.request<Record<string, unknown>>(
      'POST',
      `${this.repoPath()}/issues/${issueNumber}/comments`,
      { body },
    );
    return this.commentFromRaw(raw);
  }

  async updateIssueComment(
    commentId: number,
    body: string,
  ): Promise<GitHubComment> {
    const raw = await this.request<Record<string, unknown>>(
      'PATCH',
      `${this.repoPath()}/issues/comments/${commentId}`,
      { body },
    );
    return this.commentFromRaw(raw);
  }

  async addLabels(issueNumber: number, labels: string[]): Promise<void> {
    if (labels.length === 0) return;
    await this.request(
      'POST',
      `${this.repoPath()}/issues/${issueNumber}/labels`,
      { labels },
    );
  }

  async removeLabel(issueNumber: number, label: string): Promise<void> {
    await this.request(
      'DELETE',
      `${this.repoPath()}/issues/${issueNumber}/labels/${encodeURIComponent(label)}`,
    );
  }

  async getCollaboratorPermission(login: string): Promise<Permission> {
    let raw: Record<string, unknown>;
    try {
      raw = await this.request<Record<string, unknown>>(
        'GET',
        `${this.repoPath()}/collaborators/${encodeURIComponent(login)}/permission`,
      );
    } catch (error) {
      if (error instanceof Error && error.message.includes(' 404:'))
        return 'none';
      throw error;
    }
    const permission = String(raw.permission ?? 'none');
    if (
      permission === 'admin' ||
      permission === 'maintain' ||
      permission === 'write' ||
      permission === 'triage' ||
      permission === 'read'
    ) {
      return permission;
    }
    return 'none';
  }

  async getDefaultBranch(): Promise<string> {
    const repo = await this.request<Record<string, unknown>>(
      'GET',
      this.repoPath(),
    );
    return String(repo.default_branch ?? 'main');
  }

  async getDefaultBranchSha(): Promise<string> {
    const branch = await this.getDefaultBranch();
    const ref = await this.request<Record<string, unknown>>(
      'GET',
      `${this.repoPath()}/git/ref/heads/${encodeURIComponent(branch)}`,
    );
    const object = ref.object as Record<string, unknown> | undefined;
    return String(object?.sha ?? '');
  }

  async createPullRequest(input: {
    title: string;
    head: string;
    base: string;
    body: string;
    draft?: boolean;
  }): Promise<GitHubPullRequest> {
    const raw = await this.request<Record<string, unknown>>(
      'POST',
      `${this.repoPath()}/pulls`,
      input,
    );
    return this.pullFromRaw(raw);
  }

  async getPullRequest(pullNumber: number): Promise<GitHubPullRequest> {
    const raw = await this.request<Record<string, unknown>>(
      'GET',
      `${this.repoPath()}/pulls/${pullNumber}`,
    );
    return this.pullFromRaw(raw);
  }

  async getPullRequestDiff(pullNumber: number): Promise<string> {
    const response = await this.fetchImpl(
      `${this.baseUrl}${this.repoPath()}/pulls/${pullNumber}`,
      {
        headers: {
          Accept: 'application/vnd.github.v3.diff',
          Authorization: `Bearer ${this.config.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
    );
    if (!response.ok) {
      throw new Error(`GitHub API diff failed with ${response.status}`);
    }
    return await response.text();
  }

  async listPullRequestReviewComments(
    pullNumber: number,
  ): Promise<ReviewComment[]> {
    const raw = await this.request<Array<Record<string, unknown>>>(
      'GET',
      `${this.repoPath()}/pulls/${pullNumber}/comments?per_page=100`,
    );
    return raw.map((comment) => ({
      id: Number(comment.id),
      body: String(comment.body ?? ''),
      path: String(comment.path ?? ''),
      line: typeof comment.line === 'number' ? comment.line : null,
      user: {
        login: String(
          (comment.user as Record<string, unknown> | undefined)?.login ?? '',
        ),
        type: String(
          (comment.user as Record<string, unknown> | undefined)?.type ?? 'User',
        ),
      },
      created_at: String(comment.created_at ?? ''),
    }));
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
    await this.request(
      'POST',
      `${this.repoPath()}/pulls/${pullNumber}/reviews`,
      {
        commit_id: input.commitId,
        body: input.body,
        event: input.event,
        comments: input.comments ?? [],
      },
    );
  }

  private commentFromRaw(raw: Record<string, unknown>): GitHubComment {
    return {
      id: Number(raw.id),
      body: String(raw.body ?? ''),
      user: {
        login: String(
          (raw.user as Record<string, unknown> | undefined)?.login ?? '',
        ),
        type: String(
          (raw.user as Record<string, unknown> | undefined)?.type ?? 'User',
        ),
      },
      created_at: String(raw.created_at ?? ''),
      updated_at: String(raw.updated_at ?? raw.created_at ?? ''),
      html_url: String(raw.html_url ?? ''),
      issue_url: String(raw.issue_url ?? ''),
    };
  }

  private pullFromRaw(raw: Record<string, unknown>): GitHubPullRequest {
    const head = raw.head as Record<string, unknown> | undefined;
    const base = raw.base as Record<string, unknown> | undefined;
    return {
      number: Number(raw.number),
      title: String(raw.title ?? ''),
      body: typeof raw.body === 'string' ? raw.body : null,
      state: raw.state === 'closed' ? 'closed' : 'open',
      merged: Boolean(raw.merged),
      draft: Boolean(raw.draft),
      user: {
        login: String(
          (raw.user as Record<string, unknown> | undefined)?.login ?? '',
        ),
        type: String(
          (raw.user as Record<string, unknown> | undefined)?.type ?? 'User',
        ),
      },
      head: {
        sha: String(head?.sha ?? ''),
        ref: String(head?.ref ?? ''),
      },
      base: {
        sha: String(base?.sha ?? ''),
        ref: String(base?.ref ?? ''),
      },
      html_url: String(raw.html_url ?? ''),
      changed_files:
        typeof raw.changed_files === 'number' ? raw.changed_files : undefined,
      additions: typeof raw.additions === 'number' ? raw.additions : undefined,
      deletions: typeof raw.deletions === 'number' ? raw.deletions : undefined,
    };
  }
}

export function createGitHubClient(config: ContributionConfig): GitHubClient {
  return new RestGitHubClient(config);
}
