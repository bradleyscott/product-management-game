import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const script = fileURLToPath(
  new URL('../../scripts/ci/classify-changes.mjs', import.meta.url),
);

type Categories = {
  app: boolean;
  build: boolean;
  code: boolean;
  deps: boolean;
  docs: boolean;
  ci: boolean;
};

function classify(paths: string[]): Categories {
  const output = execFileSync(process.execPath, [script], {
    input: paths.join('\n'),
    encoding: 'utf8',
  });

  return Object.fromEntries(
    output
      .trim()
      .split('\n')
      .map((line) => {
        const [name, value] = line.split('=');
        return [name, value === 'true'];
      }),
  ) as Categories;
}

describe('classify changes', () => {
  it('skips code and build checks for docs-only changes', () => {
    expect(classify(['docs/history/design.md', 'README.md'])).toEqual({
      app: false,
      build: false,
      code: false,
      deps: false,
      docs: true,
      ci: false,
    });
  });

  it('runs the full app, build and code gate for source changes', () => {
    expect(classify(['src/App.tsx'])).toEqual({
      app: true,
      build: true,
      code: true,
      deps: false,
      docs: false,
      ci: false,
    });
  });

  it('runs only the code gate for tests', () => {
    expect(classify(['tests/engine.test.ts'])).toEqual({
      app: false,
      build: false,
      code: true,
      deps: false,
      docs: false,
      ci: false,
    });
  });

  it('runs the build checks for their own tooling', () => {
    expect(classify(['scripts/sim.ts'])).toEqual({
      app: false,
      build: true,
      code: true,
      deps: false,
      docs: false,
      ci: false,
    });
  });

  it('runs the browser test when the smoke script changes', () => {
    expect(classify(['scripts/smoke.mjs'])).toEqual({
      app: true,
      build: true,
      code: true,
      deps: false,
      docs: false,
      ci: false,
    });
  });

  it('runs the browser test when the PWA smoke script changes', () => {
    expect(classify(['scripts/pwa-smoke.mjs'])).toEqual({
      app: true,
      build: true,
      code: true,
      deps: false,
      docs: false,
      ci: false,
    });
  });

  it('flags dependency changes', () => {
    expect(classify(['package-lock.json'])).toEqual({
      app: true,
      build: true,
      code: true,
      deps: true,
      docs: false,
      ci: false,
    });
  });

  it('treats workflow and repository configuration as CI-only', () => {
    expect(
      classify(['.github/workflows/ci.yml', '.gitignore', '.prettierrc.json']),
    ).toEqual({
      app: false,
      build: false,
      code: false,
      deps: false,
      docs: false,
      ci: true,
    });
  });

  it('runs the full gate for unknown files', () => {
    expect(classify(['config/new-tool.bin'])).toEqual({
      app: true,
      build: true,
      code: true,
      deps: false,
      docs: false,
      ci: false,
    });
  });
});
