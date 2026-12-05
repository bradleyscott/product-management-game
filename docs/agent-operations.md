# Contribution agent operations

This document describes the OpenCode-first contribution automation that lives in
`scripts/contribution/` and `.github/workflows/contribution-agent.yml`.

The implementation is deliberately **dry-run by default** and **disabled until a
repository variable enables it**. It does not create external resources, push,
merge, or run live automation on its own.

## What is implemented

- A pure contribution state machine with explicit phases and labels.
- A structured implementation brief with required sections and acceptance
  criteria.
- An approval command, `/approve <comment-id-or-url>`, that binds approval to a
  specific brief comment, hash, approver, timestamp, and base commit.
- Approval invalidation when a brief or approval-sensitive comment changes.
- Separate clarification, implementation, and revision roles.
- An OpenCode runner adapter and a dry-run runner.
- A GitHub REST client behind an interface, with a local mock client for event
  replay.
- Event routing for issues, issue comments, pull-request reviews, review
  comments, and manual dispatch.
- Unit, event-replay, mocked API, and security tests.

The live OpenCode invocation, real GitHub API calls, GitHub App token exchange,
and live pull-request creation are **not verified end-to-end** in this
worktree. They require credentials and a sandbox repository.

## Roles and files

| Role              | Agent file                                                       | Code                      |
| ----------------- | ---------------------------------------------------------------- | ------------------------- |
| Clarification     | `.opencode/agents/clarify.md`                                    | `clarifyIssue()`          |
| Implementation    | `.opencode/agents/implement.md`                                  | `implementIssue()`        |
| Review / revision | `.opencode/agents/review.md` and `.opencode/agents/implement.md` | `revisePullRequest()`     |
| Event routing     | —                                                                | `router.ts`               |
| State machine     | —                                                                | `state.ts`                |
| Approval snapshot | —                                                                | `approval.ts`, `brief.ts` |
| GitHub API        | —                                                                | `github.ts`               |
| OpenCode adapter  | —                                                                | `agents.ts`               |
| Local mock        | —                                                                | `mock-github.ts`          |

## State and labels

| Phase               | Label                             | Meaning                                               |
| ------------------- | --------------------------------- | ----------------------------------------------------- |
| `clarifying`        | `contribution:clarifying`         | The clarification agent is working with the submitter |
| `ready`             | `contribution:ready-for-approval` | A brief exists, but implementation is not authorized  |
| `approved`          | `contribution:approved`           | A maintainer approved the exact brief snapshot        |
| `implementing`      | `contribution:implementing`       | An implementation run is in progress                  |
| `review-ready`      | `contribution:review-ready`       | A PR is open and waiting for maintainer review        |
| `changes-requested` | `contribution:changes-requested`  | A maintainer asked for revisions                      |
| `merged`            | `contribution:merged`             | A human merged the PR                                 |
| `blocked`           | `contribution:blocked`            | Automation stopped and needs a human                  |

Readiness and approval are separate. The clarification agent sets `ready`; only
a maintainer can move the issue to `approved`.

## Approval command

A maintainer comments on the issue:

```text
/approve https://github.com/OWNER/REPO/issues/123#issuecomment-456789
```

The approval is rejected if:

- the commenter is not a maintainer with `write`, `maintain`, or `admin`
  permission, and is not on the configured allowlist;
- the commenter is a bot;
- the command has no target or more than one target;
- the target is not a comment on the same issue and repository;
- the brief author is not a trusted automation bot;
- the brief is missing required sections or acceptance criteria;
- the brief comment was edited after creation;
- the brief was created or modified after the approval comment;
- the issue is closed;
- the base commit is missing.

The recorded approval contains the brief comment ID, SHA-256, approver, timestamp,
and base commit. Implementation checks that the current brief still matches that
record. A changed brief is not silently re-approved.

The approval does **not** authorize a merge. It authorizes one implementation run
from that snapshot.

## OpenCode-first execution

The workflow runs OpenCode in GitHub Actions:

- Clarification: `opencode run --standalone --archived --agent clarify --auto`
- Implementation: `opencode run --standalone --archived --agent implement --auto`
- Revision: `opencode run --standalone --archived --agent implement --auto`

The workflow gets model access through the GitHub OIDC exchange in
`.github/actions/opencode-auth`. Each OpenCode job has `id-token: write`; the
action exchanges the GitHub identity token for a short-lived OpenCode token and
writes it to `GITHUB_ENV` as `OPENCODE_API_KEY`. No long-lived model key is
stored in Actions secrets. The client ID is supplied through
`OPENCODE_CLIENT_ID` and must not be committed.

`--auto` is safe only because the agent permission files and the container/token
boundaries restrict what each role can do. It is not a security boundary by
itself. OpenCode permissions are also not an OS sandbox; production implementation
should run in an isolated container with restricted egress and no unrelated
secrets.

## Model configuration

No model ID is hardcoded in the code. Set repository variables:

| Variable                       | Purpose                             |
| ------------------------------ | ----------------------------------- |
| `CONTRIBUTION_MODEL_CLARIFY`   | Clarification model                 |
| `CONTRIBUTION_MODEL_IMPLEMENT` | First-pass implementation model     |
| `CONTRIBUTION_MODEL_REVIEW`    | Independent review / revision model |

The recommended starting point, verified against the current OpenCode Console
model catalogue, is:

```text
CONTRIBUTION_MODEL_CLARIFY=opencode/claude-haiku-5-5
CONTRIBUTION_MODEL_IMPLEMENT=opencode/deepseek-v4.1-flash
CONTRIBUTION_MODEL_REVIEW=opencode/claude-sonnet-5-5
```

These are examples, not hardcoded defaults. See
[`contribution-config.md`](contribution-config.md) for a copyable variable
block. Run `opencode models` in your workspace and use exact IDs that exist there. Console prices and availability
change. DeepSeek V4.1 Flash is a cheap open-weight option, but independent
benchmarks place Claude Haiku 5.5 at similar cost with stronger coding-agent
scores; use your own repository evaluation before committing a model mix.

Cheap-first escalation:

1. Clarify with Haiku.
2. Implement with DeepSeek V4.1 Flash.
3. Review with Sonnet.
4. Retry implementation with Sonnet if tests fail, the review finds a blocking
   issue, the task touches security/state/CI, or the model reports a missing
   requirement.

The GitHub OIDC exchange is the default live credential path. A single
`OPENCODE_CLIENT_ID` serves all roles; the exchanged token is scoped by the
OpenCode workspace and budget. If OIDC is unavailable, a Console service-account
key restricted to **Models: Request** can be used instead, but that fallback is
not wired into this scaffold.

## Credentials and repository variables

Credentials:

- `OPENCODE_CLIENT_ID` — repository variable, or secret if OpenCode says it is
  sensitive. It is the OAuth client ID used for the GitHub OIDC exchange.
- No long-lived model key is required for OpenCode. The workflow exchanges a
  GitHub Actions OIDC token for a short-lived OpenCode access token and puts it
  in `OPENCODE_API_KEY` only inside the job environment.

Repository variables:

- `CONTRIBUTION_ENABLED=true` — enables the workflow. Default is absent/disabled.
- `CONTRIBUTION_DRY_RUN=true` — safe default. Set `false` only for the sandbox
  or a deliberate pilot.
- `CONTRIBUTION_ALLOW_IMPLEMENTATION=true` — required for the write-capable
  implementation job. Default disabled.
- `CONTRIBUTION_ALLOW_REVISION=true` — required for review-triggered revisions.
  Default disabled.
- `CONTRIBUTION_MAINTAINERS` — comma-separated logins, or use a team in a later
  iteration.
- `CONTRIBUTION_TRUSTED_BOTS` — defaults to `github-actions[bot]` in the
  workflow. Add the GitHub App bot login if you move to App tokens.
- `CONTRIBUTION_MODEL_*` — model IDs.
- `OPENCODE_CLIENT_ID` — OIDC client ID; use a variable unless OpenCode says it
  is sensitive, then add it as a secret with the same name.
- `CONTRIBUTION_MAX_CLARIFY_ROUNDS`, `CONTRIBUTION_MAX_REVISION_ROUNDS`,
  `CONTRIBUTION_MAX_RUNTIME_MINUTES`.

GitHub credentials are unavoidable. For a minimal scaffold the workflow uses the
repository `GITHUB_TOKEN` with job-scoped permissions. For production, replace
it with two GitHub Apps:

- Clarification App: Issues read/write, Contents read, Metadata read.
- Implementation App: Contents read/write, Pull requests read/write, Issues
  read/write, Metadata read, optional Actions/Checks read.

Do not grant Administration, Workflows write, Secrets, Deployments, or Packages.
Do not give the agent a merge-capable token. Enforce human-only merge with branch
protection and required human review.

## Safe defaults and disabled automation

The workflow is inert unless `CONTRIBUTION_ENABLED=true`. The implementation and
revision jobs additionally require `CONTRIBUTION_DRY_RUN=false` and their
specific allow flags.

When an approval is **newly recorded** by the approval job, a dependent
`implement-on-approval` job starts automatically in the same workflow run. This
avoids the `GITHUB_TOKEN` cross-workflow trigger limitation and keeps the
approval and implementation in one auditable run. Dry-run approvals and
already-recorded approvals do not start it. A manual `workflow_dispatch`
implementation job remains available as a retry path.

The automatic job is still gated by `CONTRIBUTION_ALLOW_IMPLEMENTATION=true`, so
the workflow remains disabled until you explicitly enable write-capable
implementation.

## Local verification

Run:

```bash
npm run test:contribution
npm run typecheck
npm run lint
```

The contribution tests cover:

- brief hashing, required sections, acceptance criteria, and `TBD` rejection;
- approval command parsing, maintainer checks, bot rejection, wrong issue/repo,
  edited briefs, post-approval briefs, and hash mismatch;
- state transitions, no implementation without approval, invalidation, and no
  merge action;
- event routing, bot-loop suppression, review routing, and manual dispatch;
- mocked API orchestration, idempotent dry-run clarification, trusted approval
  records, changed-brief rejection, and dry-run implementation/revision;
- prompt fencing and absence of hardcoded model IDs.

Replay a fixture without any external writes:

```bash
CONTRIBUTION_ENABLED=true \
CONTRIBUTION_DRY_RUN=true \
CONTRIBUTION_GITHUB_MOCK=true \
CONTRIBUTION_TRUSTED_BOTS='github-actions[bot]' \
CONTRIBUTION_MAINTAINERS=maintainer \
GITHUB_EVENT_NAME=issues \
GITHUB_EVENT_PATH=tests/contribution/fixtures/issue-opened.json \
GITHUB_TOKEN=mock \
npx tsx scripts/contribution/cli.ts event
```

The mock client only prints the actions it would take. It never calls GitHub.

## nektos/act

Docker is available in this environment. `act` v0.2.99 was used only for
workflow parsing and dry-run validation. It is not installed in the repository.

Verified:

```bash
act -l -W .github/workflows/contribution-agent.yml
act -n issues -W .github/workflows/contribution-agent.yml \
  -e tests/contribution/fixtures/issue-opened.json \
  -P ubuntu-latest=catthehacker/ubuntu:act-latest \
  --var CONTRIBUTION_ENABLED=true \
  --var CONTRIBUTION_DRY_RUN=true
```

`act` limitations relevant to this workflow, from the official documentation:

- `job.permissions` is ignored.
- `concurrency` is ignored.
- `job.timeout-minutes` is ignored.
- The `github` context is incomplete.
- OIDC is not defined; GitHub App OIDC token exchange is not a local test.
- `GITHUB_TOKEN` is not provided automatically; you must pass a token or use the
  mock client.
- Default runner images are incomplete compared with GitHub-hosted runners.
- Docker containers do not match GitHub's fully virtualized runner.

Therefore `act` is useful for workflow syntax, job selection, and dry-run
plumbing. It is **not** suitable for proving authorization, secret isolation,
branch protection, or live GitHub API behavior. Use the local mock/event tests
for orchestration, and a private sandbox repository for real Actions integration.

## Sandbox Actions plan

When credentials are available:

1. Create a private sandbox repository with the same branch protection as
   production.
2. Install the test Apps and add only test secrets.
3. Run clarification and approval in dry-run first.
4. Run implementation only with `CONTRIBUTION_ALLOW_IMPLEMENTATION=true` and
   `CONTRIBUTION_DRY_RUN=false`.
5. Verify unauthorized approvals, changed briefs, duplicate events, bot loops,
   prompt injection, secret redaction, and merge prevention.
6. Run a full issue → brief → approval → PR → review → revision → human merge
   loop.
7. Only then consider a production dry-run and a one-maintainer pilot.

## Known limitations

- The GitHub OIDC exchange is based on the OpenCode-provided snippet. I did not
  independently verify the endpoint or client ID in the current OpenCode docs.
  Test it in the sandbox before enabling live agents.
- The live OpenCode CLI output format is not verified here. The adapter captures
  stdout as text and assumes the agent emits a brief or review text.
- The live GitHub API client is type-checked and mock-tested but not exercised
  against GitHub in this worktree.
- The scaffold uses `GITHUB_TOKEN`, not separate GitHub Apps. Production should
  use App installation tokens with narrower permissions.
- The implementation job trusts the agent to create a branch and PR. A hardened
  version should create the branch/PR through a constrained API wrapper.
- The review prompt is read-only; the revision prompt uses the implementation
  agent. Both require a maintainer to trigger or approve.
- The automatic implementation job runs in the same workflow run as approval.
  It is not a separate cross-workflow dispatch.
- The implementation job uses the repository `GITHUB_TOKEN`, not a separate
  GitHub App. Production should use App installation tokens.
