import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface CommandResult {
  stdout: string;
  stderr: string;
}

export type GitRunner = (
  args: string[],
  options: { cwd: string; env?: NodeJS.ProcessEnv },
) => Promise<CommandResult>;

export const runGit: GitRunner = async (args, options) => {
  const { stdout, stderr } = await execFileAsync('git', args, {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    maxBuffer: 16 * 1024 * 1024,
  });
  return { stdout: stdout.toString(), stderr: stderr.toString() };
};

export interface WorkspaceVerification {
  branch: string;
  baseSha: string;
  headSha: string;
  commitCount: number;
  changedFiles: string[];
}

export interface ImplementationWorkspace {
  prepare(input: {
    baseSha: string;
    branch: string;
    committerName: string;
    committerEmail: string;
  }): Promise<void>;
  verify(input: {
    baseSha: string;
    branch: string;
  }): Promise<WorkspaceVerification>;
  publish(input: {
    branch: string;
    repo: string;
    token: string;
  }): Promise<void>;
}

const DENIED_PATHS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /^\.github\//, reason: 'CI and workflow files' },
  { pattern: /^\.opencode\//, reason: 'agent permission files' },
  { pattern: /^scripts\/contribution\//, reason: 'contribution automation' },
  { pattern: /^\.npmrc$/, reason: 'npm registry configuration' },
  { pattern: /^\.gitmodules$/, reason: 'submodule configuration' },
  { pattern: /(^|\/)\.env(\.|$)/, reason: 'environment files' },
  { pattern: /\.pem$/, reason: 'private keys' },
  { pattern: /\.key$/, reason: 'private keys' },
  { pattern: /(^|\/)secrets\//, reason: 'secret material' },
  { pattern: /(^|\/)id_(rsa|ed25519|ecdsa|dsa)(\.pub)?$/, reason: 'SSH keys' },
];

export function deniedPathReason(path: string): string | undefined {
  return DENIED_PATHS.find(({ pattern }) => pattern.test(path))?.reason;
}

function lines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export class GitImplementationWorkspace implements ImplementationWorkspace {
  constructor(
    private readonly cwd: string,
    private readonly git: GitRunner = runGit,
  ) {}

  private async run(
    args: string[],
    env?: NodeJS.ProcessEnv,
  ): Promise<CommandResult> {
    return await this.git(args, { cwd: this.cwd, env });
  }

  async prepare(input: {
    baseSha: string;
    branch: string;
    committerName: string;
    committerEmail: string;
  }): Promise<void> {
    await this.run(['checkout', '--quiet', '--force', '-B', input.branch]);
    await this.run(['reset', '--quiet', '--hard', input.baseSha]);
    await this.run(['config', 'user.name', input.committerName]);
    await this.run(['config', 'user.email', input.committerEmail]);
    const status = await this.run(['status', '--porcelain']);
    if (status.stdout.trim()) {
      throw new Error(
        'The workspace is not clean before the implementation agent starts.',
      );
    }
  }

  async verify(input: {
    baseSha: string;
    branch: string;
  }): Promise<WorkspaceVerification> {
    const status = await this.run(['status', '--porcelain']);
    if (status.stdout.trim()) {
      throw new Error(
        'The implementation agent left uncommitted changes. Commit them before the harness publishes.',
      );
    }
    const branch = (
      await this.run(['rev-parse', '--abbrev-ref', 'HEAD'])
    ).stdout.trim();
    if (branch !== input.branch) {
      throw new Error(
        `The implementation agent left the expected branch (${input.branch}).`,
      );
    }
    const commitCount = Number.parseInt(
      (await this.run(['rev-list', '--count', `${input.baseSha}..HEAD`]))
        .stdout,
      10,
    );
    if (!Number.isSafeInteger(commitCount) || commitCount < 1) {
      throw new Error('The implementation agent made no commits.');
    }
    const merges = await this.run([
      'rev-list',
      '--merges',
      `${input.baseSha}..HEAD`,
    ]);
    if (merges.stdout.trim()) {
      throw new Error(
        'The implementation branch contains merge commits; a linear series is required.',
      );
    }
    const changedFiles = lines(
      (await this.run(['diff', '--name-only', `${input.baseSha}...HEAD`]))
        .stdout,
    );
    if (changedFiles.length === 0) {
      throw new Error('The implementation branch changes no files.');
    }
    const denied = changedFiles
      .map((file) => ({ file, reason: deniedPathReason(file) }))
      .filter(
        (entry): entry is { file: string; reason: string } =>
          entry.reason !== undefined,
      );
    if (denied.length > 0) {
      throw new Error(
        `The implementation branch changes protected paths: ${denied
          .map((entry) => `${entry.file} (${entry.reason})`)
          .join(', ')}`,
      );
    }
    const headSha = (await this.run(['rev-parse', 'HEAD'])).stdout.trim();
    return {
      branch,
      baseSha: input.baseSha,
      headSha,
      commitCount,
      changedFiles,
    };
  }

  async publish(input: {
    branch: string;
    repo: string;
    token: string;
  }): Promise<void> {
    const [owner, name] = input.repo.split('/');
    if (!owner || !name) {
      throw new Error(`Invalid repository "${input.repo}".`);
    }
    const auth = Buffer.from(`x-access-token:${input.token}`).toString(
      'base64',
    );
    await this.run(
      [
        'push',
        '--porcelain',
        `https://github.com/${owner}/${name}.git`,
        `HEAD:refs/heads/${input.branch}`,
      ],
      {
        GIT_TERMINAL_PROMPT: '0',
        GIT_CONFIG_COUNT: '1',
        GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
        GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${auth}`,
      },
    );
  }
}
