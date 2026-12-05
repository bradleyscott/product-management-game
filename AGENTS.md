# Agent instructions

This repository is set up so coding agents can work safely in small, reviewable
changes. The same rules apply to humans.

## Before changing anything

1. Read `README.md` and the relevant part of `docs/`.
2. Run `npm ci` once. Use the Node version in `.nvmrc`.
3. Create a branch. Do not work directly on `main`.
4. Keep the change focused. Do not mix refactors, formatting and behaviour
   changes in one pull request unless the formatting is required by tooling.

## Required local checks

Run the full local gate before committing:

```bash
npm run check
```

That runs formatting, linting, type checks, unit tests, state checks and a
production build. If you touched the browser flow, also run:

```bash
npx playwright install chromium # once
npm run dev -- --host 127.0.0.1 --port 5173
SMOKE_URL=http://127.0.0.1:5173 npm run smoke
```

## Security rules

- Never commit secrets, tokens, cookies, private URLs or `.env` files.
- Never print environment variables into logs or test output.
- Use placeholders in tests and documentation.
- Do not disable, weaken or skip CI checks to make a change pass.
- Do not bypass hooks with `--no-verify`, force-push protected branches, or
  rewrite shared history.
- If a secret is suspected, stop, do not commit it, and report it privately.
- Do not add a dependency without checking why it is needed and reviewing the
  lockfile diff.

## Pull requests

- Open a pull request; do not push directly to `main`.
- Keep commits small and explain the intent in the PR template.
- Include the tests or checks you ran.
- Update tests and documentation when behaviour changes.
- Disclose agent-authored changes in the PR template.
- Wait for human review before merging security-sensitive changes (CI,
  authentication, dependencies, secrets, release or deployment config).

## Do not

- Commit `dist/`, `coverage/`, browser caches, or generated reports other than
  the intentionally tracked `sim-report.md`.
- Change production behaviour just to satisfy a snapshot or a flaky test.
- Delete tests to make the pipeline green.
- Commit screenshots or binaries unless they are deliberate documentation.
