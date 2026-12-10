#!/usr/bin/env node
// Classifies changed repository paths for the GitHub Actions workflows.
//
// The workflows pipe `git diff --name-only` output into this script so heavy
// jobs can be skipped for changes that cannot affect them. Paths that match no
// known category are treated as application code: a new file must not silently
// opt out of checks.
//
// Prints one `name=value` line per category, suitable for $GITHUB_OUTPUT.

import { readFileSync } from 'node:fs';

const PATTERNS = {
  // Browser-facing files: the production game and the smoke tests that drive it.
  app: [
    /^src\//,
    /^public\//,
    /^index\.html$/,
    /^vite\.config\.ts$/,
    /^tsconfig\.json$/,
    /^\.nvmrc$/,
    /^package(?:-lock)?\.json$/,
    /^scripts\/build-share-pages\.ts$/,
    /^scripts\/share-pages\.ts$/,
    /^scripts\/smoke\.mjs$/,
    /^scripts\/pwa-smoke\.mjs$/,
  ],
  // Build, state and balance checks that do not need a browser.
  build: [
    /^sim-report\.md$/,
    /^scripts\/check-state\.ts$/,
    /^scripts\/sim\.ts$/,
    /^scripts\/check-bundle\.mjs$/,
  ],
  // Anything that format, lint, type and unit tests can cover.
  code: [
    /^src\//,
    /^public\//,
    /^tests\//,
    /^scripts\//,
    /^index\.html$/,
    /^vite\.config\.ts$/,
    /^vite\.config\.local\.example\.mjs$/,
    /^vitest\.config\.ts$/,
    /^tsconfig\.json$/,
    /^eslint\.config\.js$/,
    /^\.nvmrc$/,
    /^package(?:-lock)?\.json$/,
    /^sim-report\.md$/,
  ],
  deps: [/^package(?:-lock)?\.json$/],
  docs: [/\.(?:md|mdx|png|jpe?g|gif|webp)$/i, /^docs\//, /^LICENSE$/],
  ci: [
    /^\.github\//,
    /^\.opencode\//,
    /^\.git(?:ignore|attributes)$/,
    /^\.editorconfig$/,
    /^\.prettier(?:ignore|rc\.json)$/,
  ],
};

export function classify(paths) {
  const changed = new Set();

  for (const path of paths) {
    let matched = false;

    for (const [category, matchers] of Object.entries(PATTERNS)) {
      if (matchers.some((matcher) => matcher.test(path))) {
        changed.add(category);
        matched = true;
      }
    }

    if (!matched) {
      // Unknown files get the full application gate.
      changed.add('app');
      changed.add('build');
      changed.add('code');
    }
  }

  return {
    app: changed.has('app'),
    build: changed.has('build') || changed.has('app'),
    code: changed.has('code'),
    deps: changed.has('deps'),
    docs: changed.has('docs'),
    ci: changed.has('ci'),
  };
}

const paths = readFileSync(0, 'utf8')
  .split(/\r?\n|\0/)
  .map((path) => path.trim())
  .filter(Boolean);

for (const [category, changed] of Object.entries(classify(paths))) {
  console.log(`${category}=${changed}`);
}
