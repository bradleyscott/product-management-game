# Contributing

Thanks for helping with Table Stakes. This project uses a small, strict pipeline so
agents and humans can make changes without weakening the repository.

## Setup

```bash
npm ci
npm run dev
```

Use the Node version in `.nvmrc` (Node 22). The game runs at
<http://localhost:5173>. For LAN or device testing, copy
`vite.config.local.example.mjs` to `vite.config.local.mjs` and add your
hostname there; the local file is gitignored.

## Checks

```bash
npm run format        # write Prettier formatting
npm run format:check  # verify formatting
npm run lint          # ESLint, zero warnings
npm run typecheck     # TypeScript
npm test              # Vitest unit tests
npm run test:coverage # unit tests + coverage report
npm run check:state   # engine state/dialogue consistency checks
npm run build         # production build
npm run sim           # deterministic balance report
npm run smoke         # browser smoke test (requires Playwright Chromium)
npm run screenshots   # rebuild every image in docs/screenshots
```

`npm run check` is the full local gate and mirrors the main CI job. Do not edit
screenshots by hand; regenerate them so they match the current build.

For the browser test:

```bash
npx playwright install chromium
npm run dev -- --host 127.0.0.1 --port 5173
SMOKE_URL=http://127.0.0.1:5173 npm run smoke
```

## Pull requests

- Branch from `main`; never commit directly to `main`.
- Keep PRs focused and reviewable.
- Add or update tests for behaviour changes.
- Update `README.md` or `docs/` when the player-facing behaviour changes.
- Run `npm run check` and report the result in the PR.
- Do not merge with failing required checks.

## Repository settings to enable on GitHub

These cannot be enforced from source control, so configure them in the
repository settings:

- **Branch protection / ruleset for `main`**
  - Require a pull request before merging.
  - Require at least one approval.
  - Dismiss stale approvals when new commits are pushed.
  - Require review from Code Owners if a `CODEOWNERS` file is added.
  - Require the CI quality, security and browser-smoke jobs, plus CodeQL and
    the dependency-review check. Select them from the branch-protection
    check list after the first workflow run.
  - Require conversation resolution.
  - Block force pushes and branch deletion.
- **Code security**
  - Enable Dependabot alerts and security updates.
  - Enable secret scanning and push protection.
  - Enable CodeQL default setup if you prefer it over the checked-in workflow.
- **Actions**
  - Keep the default `GITHUB_TOKEN` permissions read-only.
  - Require approval for first-time contributors if the repository is public.
- **Releases**
  - The project is released under the MIT License; see `LICENSE`.

## Commit style

Conventional-style prefixes are preferred and match the existing history:

```text
feat: add chapter select
fix: record legal review in either order
test: cover focus capacity
chore: update dependencies
```

## Security

Please read `SECURITY.md`. Never include secrets in commits, issues, pull
requests, screenshots or test fixtures.
