import { describe, expect, it } from 'vitest';
import {
  deniedPathReason,
  GitImplementationWorkspace,
  type GitRunner,
} from '../../scripts/contribution/publish';

function gitStub(answers: Array<[string, string]>): {
  run: GitRunner;
  calls: Array<{ args: string[]; env?: NodeJS.ProcessEnv }>;
} {
  const calls: Array<{ args: string[]; env?: NodeJS.ProcessEnv }> = [];
  const run: GitRunner = async (args, options) => {
    calls.push({ args, env: options.env });
    const key = args.join(' ');
    const match = answers.find(([prefix]) => key.startsWith(prefix));
    if (!match) throw new Error(`unexpected git ${key}`);
    return { stdout: match[1], stderr: '' };
  };
  return { run, calls };
}

describe('implementation workspace', () => {
  it('denies protected paths', () => {
    expect(deniedPathReason('.github/workflows/ci.yml')).toBeTruthy();
    expect(deniedPathReason('.opencode/agents/implement.md')).toBeTruthy();
    expect(
      deniedPathReason('scripts/contribution/orchestrator.ts'),
    ).toBeTruthy();
    expect(deniedPathReason('.npmrc')).toBeTruthy();
    expect(deniedPathReason('.gitmodules')).toBeTruthy();
    expect(deniedPathReason('.env')).toBeTruthy();
    expect(deniedPathReason('config/.env.local')).toBeTruthy();
    expect(deniedPathReason('certs/key.pem')).toBeTruthy();
    expect(deniedPathReason('certs/key.key')).toBeTruthy();
    expect(deniedPathReason('secrets/token')).toBeTruthy();
    expect(deniedPathReason('id_ed25519')).toBeTruthy();
    expect(deniedPathReason('src/app.ts')).toBeUndefined();
  });

  it('verifies a clean linear branch and reports changed files', async () => {
    const { run } = gitStub([
      ['status --porcelain', ''],
      ['rev-parse --abbrev-ref HEAD', 'agent/1-mobile\n'],
      ['rev-list --count', '2\n'],
      ['rev-list --merges', ''],
      ['diff --name-only', 'src/a.ts\nsrc/b.ts\n'],
      ['rev-parse HEAD', 'head-sha\n'],
    ]);
    const workspace = new GitImplementationWorkspace('/repo', run);
    const result = await workspace.verify({
      baseSha: 'base',
      branch: 'agent/1-mobile',
    });
    expect(result).toEqual({
      branch: 'agent/1-mobile',
      baseSha: 'base',
      headSha: 'head-sha',
      commitCount: 2,
      changedFiles: ['src/a.ts', 'src/b.ts'],
    });
  });

  it('rejects uncommitted changes and protected paths', async () => {
    const dirty = new GitImplementationWorkspace(
      '/repo',
      gitStub([['status --porcelain', ' M src/a.ts\n']]).run,
    );
    await expect(
      dirty.verify({ baseSha: 'base', branch: 'agent/1' }),
    ).rejects.toThrow(/uncommitted/);

    const protectedPath = new GitImplementationWorkspace(
      '/repo',
      gitStub([
        ['status --porcelain', ''],
        ['rev-parse --abbrev-ref HEAD', 'agent/1\n'],
        ['rev-list --count', '1\n'],
        ['rev-list --merges', ''],
        ['diff --name-only', '.github/workflows/ci.yml\n'],
      ]).run,
    );
    await expect(
      protectedPath.verify({ baseSha: 'base', branch: 'agent/1' }),
    ).rejects.toThrow(/protected paths/);
  });

  it('rejects an empty branch and merge commits', async () => {
    const empty = new GitImplementationWorkspace(
      '/repo',
      gitStub([
        ['status --porcelain', ''],
        ['rev-parse --abbrev-ref HEAD', 'agent/1\n'],
        ['rev-list --count', '0\n'],
      ]).run,
    );
    await expect(
      empty.verify({ baseSha: 'base', branch: 'agent/1' }),
    ).rejects.toThrow(/no commits/);

    const merged = new GitImplementationWorkspace(
      '/repo',
      gitStub([
        ['status --porcelain', ''],
        ['rev-parse --abbrev-ref HEAD', 'agent/1\n'],
        ['rev-list --count', '2\n'],
        ['rev-list --merges', 'abc123\n'],
      ]).run,
    );
    await expect(
      merged.verify({ baseSha: 'base', branch: 'agent/1' }),
    ).rejects.toThrow(/merge commits/);
  });

  it('pushes with an authorization header that is not in the URL', async () => {
    const { run, calls } = gitStub([['push --porcelain', 'done\n']]);
    const workspace = new GitImplementationWorkspace('/repo', run);
    await workspace.publish({
      branch: 'agent/1-mobile',
      repo: 'o/r',
      token: 'secret-token',
    });
    const call = calls.at(-1);
    expect(call?.args).toContain('https://github.com/o/r.git');
    expect(call?.args.join(' ')).not.toContain('secret-token');
    expect(call?.env?.GIT_CONFIG_VALUE_0).toContain(
      Buffer.from('x-access-token:secret-token').toString('base64'),
    );
  });
});
