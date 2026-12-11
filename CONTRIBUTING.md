# Contributing

Thanks for helping with Table Stakes. This project uses a small, strict pipeline so
agents and humans can make changes without weakening the repository.

Direct commits are restricted. The public contribution path is issue-first:
anyone can open an issue, a clarification agent works with the submitter until
another agent can implement the request, and code changes land through reviewed
pull requests. The full workflow is in
[`docs/contribution-workflow.md`](docs/contribution-workflow.md).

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
npm run lint:cache    # ESLint with a local cache for repeated runs
npm run typecheck     # TypeScript
npm test              # Vitest unit tests
npm run test:coverage # unit tests + coverage report
npm run check:state   # engine state/dialogue consistency checks
npm run build         # production build
npm run sim           # deterministic balance report
npm run smoke         # browser smoke test (requires Playwright Chromium)
npm run smoke:fast    # smoke test at the lower resolution CI uses
npm run screenshots   # rebuild every image in docs/screenshots
```

`npm run check` is the full local gate and mirrors the main CI job. Use
`npm run check:quick` while iterating, then run `npm run check` once before
committing. CI repeats the full gate, so do not duplicate it after every edit.
Do not edit screenshots by hand; regenerate them so they match the current
build.

CI runs the checks that fit the changed paths. Documentation and workflow-only
changes run the Prettier check and the secret scan; source changes run the
quality gate; browser-facing changes also run the browser and PWA smoke tests;
package changes also run the dependency review, audit and SBOM. The filter is in
`scripts/ci/classify-changes.mjs`. It is applied as job-level conditions inside
each workflow, not as workflow-level path filters, so required checks still
report success when a category is skipped. Workflows use the classifier from the
base commit, so a pull request cannot choose to skip its own checks; if the base
has no classifier yet, every category runs.

For the browser test:

```bash
npx playwright install --only-shell chromium
npm run dev -- --host 127.0.0.1 --port 5173
SMOKE_URL=http://127.0.0.1:5173 npm run smoke:fast
```

## Issues

- Open an issue with the bug or feature template. You do not need a complete
  specification to start.
- Answer the clarification agent's follow-up questions. The agent summarises the
  agreed detail in the issue so it is the source of truth for implementation.
- An issue is ready when another agent could implement it from the issue alone.
  The checklist is in
  [`docs/contribution-workflow.md`](docs/contribution-workflow.md#when-an-issue-is-ready).

## Agent-assisted contributions

The issue-first workflow is implemented as a dry-run-by-default scaffold:

- `scripts/contribution/` contains the state machine, approval snapshot,
  prompts, GitHub client and local mock.
- `.github/workflows/contribution-agent.yml` is disabled until the repository
  variable `CONTRIBUTION_ENABLED=true`.
- `.opencode/agents/` contains the clarification, implementation and review
  roles.
- The maintainer command is `/approve` for the latest brief, or
  `/approve <brief-comment-url-or-id>` for a specific brief. Clarification
  does not authorize implementation.
- A newly recorded approval starts the separate implementation job
  automatically, still behind the `CONTRIBUTION_ALLOW_IMPLEMENTATION` gate.
  Revision remains a separate maintainer-triggered run. Agents do not merge.

See [`docs/agent-operations.md`](docs/agent-operations.md) for credentials, model
variables, safe defaults and local tests.

```bash
npm run test:contribution
```

## Implementation pull requests

- Branch from `main`; never commit directly to `main`.
- Link the issue the pull request implements.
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
  - Restrict direct pushes to `main`.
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
- **Issues**
  - Keep issues enabled so anyone can propose a change.
  - Use the bug and feature templates; the clarification agent can ask for
    missing detail.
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
