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
- An approval command, `/approve` or `/approve <comment-id-or-url>`, that binds
  approval to a specific brief comment, hash, approver, timestamp, and base
  commit. A bare command approves the latest brief on the issue.
- Approval invalidation when a brief or approval-sensitive comment changes.
- Separate clarification, implementation, and revision roles.
- An OpenCode runner adapter and a dry-run runner.
- Live agent log streaming, partial-output capture and process-group timeout
  handling.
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

There is also a `contribution:blocked` label. When the clarification round limit is
reached the bot applies it and stops posting further limit notices. A maintainer
removes it to re-open the thread.

Readiness and approval are separate. The clarification agent sets `ready`; only
a maintainer can move the issue to `approved`.

## Who can start clarification

Anyone can open an issue and the clarification bot responds. The job ignores
comments authored by bots so it does not loop on its own output, and the
per-issue round limit stops a thread that keeps going. The GitHub Actions and
OpenCode budgets are the backstop against unsolicited volume; monitor them while
the repository accepts external issues.

## Clarify agent scope

The clarification agent can read the repository so it can cite the relevant
code, but it cannot read outside the checkout. Its agent file denies
`external_directory`, `.env`, key and secret paths, and its process does not
receive `GITHUB_TOKEN` or `GH_TOKEN`. The bot posts only validated output, with
known secrets redacted and a size cap. Contribution control markers are removed
from issue and comment text before prompting so a user cannot make the model
echo a brief or approval marker.

## Implementation publishing

The implementation agent keeps the raw issue body as context, but it has no
GitHub write token. The harness checks out the approved base commit, creates the
`agent/<issue>-<slug>` branch, and gives that environment to the agent. The agent
commits locally; it does not push and cannot open a pull request. Its prompt says
so and the agent file denies `git push` and `gh pr create`.

After the agent exits, the trusted orchestrator:

- rejects uncommitted changes, a different branch, merge commits, an empty series;
- rejects changes to CI, agent permission files, contribution automation, env
  files, keys and secret paths;
- pushes the branch with the implementation App token in the trusted process
  only, using an HTTP authorization header passed through the child environment;
- opens a draft pull request with the issue link, brief and approval references,
  base and head commits, and the agent summary.

Partial work from a failed or timed-out run is still verified and published as a
draft when it passes the same checks, so a run does not lose committed work.

The implementation job blocks egress with `step-security/harden-runner` and
allows only GitHub, npm, the OpenCode endpoints and `models.dev`. It also
disables sudo and containers, so the agent cannot change the egress policy.
The allowed endpoint list lives in `.github/workflows/contribution-agent.yml`;
add a host there if a live run needs one.

Repository checks run without the GitHub token, because the agent environment is
sanitized. The required CI checks on the draft pull request are the authoritative
result; the implementation job does not need a write token to run them.

The write token stays in the trusted orchestrator process. The agent is a child
process with the token removed from its environment. On GitHub-hosted Linux
runners the default Yama `ptrace_scope=1` prevents a child from reading its
parent's environment, and the egress allowlist limits where anything could be
sent. If you move this workflow to a self-hosted runner, confirm the same
process-isolation and egress controls hold before enabling implementation.

## Approval command

A maintainer comments on the issue:

```text
/approve
```

This approves the latest implementation brief on the issue. The explicit form
binds to a named brief and is useful when several briefs exist:

```text
/approve https://github.com/OWNER/REPO/issues/123#issuecomment-456789
```

The approval is rejected if:

- the commenter is not a maintainer with `write`, `maintain`, or `admin`
  permission, and is not on the configured allowlist;
- the commenter is a bot;
- the command has more than one target;
- a bare command finds no brief on the issue;
- an explicit target is not a comment on the same issue and repository;
- the brief author is not a trusted automation bot;
- the brief is missing required sections or acceptance criteria;
- the brief comment was edited after creation;
- the brief was created or modified after the approval comment;
- the issue is closed;
- the base commit is missing.

The recorded approval contains the brief comment ID, SHA-256, approver, timestamp,
base commit, and the original `/approve` comment ID. Implementation checks that
the current brief still matches that record and re-reads the linked `/approve`
comment to confirm it still exists, is unedited, names the same brief, and was
posted by the recorded maintainer. A changed brief or approval comment is not
silently re-approved.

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

Each run has a wall-clock budget (`CONTRIBUTION_MAX_RUNTIME_MINUTES`, 45 minutes
for implementation and revision by default). The adapter streams the agent's
stdout and stderr into the job log, keeps a bounded copy, and terminates the
whole process group with `SIGTERM`, followed by `SIGKILL` if the agent does not
exit. The failure comment includes the tail of the partial output with known
tokens redacted.

The implementation prompt asks the agent to commit to the branch the harness
checked out, and not to push or open a pull request. The harness publishes after
the agent exits. An interrupted run can then be retried from committed work
instead of starting over.

The implementation agent also has a tool-step budget in
`.opencode/agents/implement.md` (120 steps). Steps and wall-clock time are
separate limits; a run can stop on either. The step budget is deliberately well
above the normal path so a run does not stop while still making progress, and
the harness publishes committed work from a step-limited run as a draft.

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
- `CLARIFY_APP_PRIVATE_KEY` — repository secret with the clarification App's
  private key (the `.pem` file, including its BEGIN/END lines).
- `IMPLEMENT_APP_PRIVATE_KEY` — repository secret with the implementation App's
  private key.
- `CLARIFY_APP_ID` and `IMPLEMENT_APP_ID` — repository variables with the App
  IDs or client IDs. The token action receives them as its `client-id` input.
  Both values are public configuration, not secrets.

Repository variables:

- `CONTRIBUTION_ENABLED=true` — enables the workflow. Default is absent/disabled.
- `CONTRIBUTION_DRY_RUN=true` — safe default. Set `false` only for the sandbox
  or a deliberate pilot.
- `CONTRIBUTION_ALLOW_IMPLEMENTATION=true` — required for the write-capable
  implementation job. Default disabled.
- `CONTRIBUTION_ALLOW_REVISION=true` — required for review-triggered revisions.
  Default disabled.
- `CONTRIBUTION_MAINTAINERS` — optional comma-separated allowlist. When it is
  empty, the workflow accepts repository `write`, `maintain`, or `admin`
  permission from the GitHub API.
- `CONTRIBUTION_TRUSTED_BOTS` — optional override. The workflow derives
  `table-stakes-clarify[bot]` and `table-stakes-implement[bot]` from the minted
  App tokens. Set this only to pin a different bot login.
- `CONTRIBUTION_MODEL_*` — model IDs.
- `OPENCODE_CLIENT_ID` — OIDC client ID; use a variable unless OpenCode says it
  is sensitive, then add it as a secret with the same name.
- `CONTRIBUTION_MAX_CLARIFY_ROUNDS`, `CONTRIBUTION_MAX_REVISION_ROUNDS`,
  `CONTRIBUTION_MAX_RUNTIME_MINUTES`.

GitHub credentials are unavoidable. The workflow uses two private GitHub Apps:

- Clarification App: Metadata read, Contents read, Issues read/write.
- Implementation App: Metadata read, Contents read/write, Pull requests
  read/write, Issues read/write. Actions and Checks read are optional.

`.github/actions/contribution-tokens` mints both installation tokens inside
every job. The workflow's own `GITHUB_TOKEN` stays read-only, so a compromised
step cannot push, comment, or merge with it. Installation tokens expire after one
hour and are revoked when the job finishes; the job timeouts are below that
limit.

Do not grant Administration, Workflows write, Secrets, Deployments, or Packages.
Do not give either App merge access. The implementation App may push `agent/*`
branches and open pull requests, but `main` stays protected. Enforce human-only
merge with branch protection and required human review.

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
- The local `contribution-tokens` action calls the GitHub API and cannot mint
  installation tokens under `act`. `-n` still parses the workflow; a real dry run
  needs GitHub-hosted runners and the App secrets.
- Default runner images are incomplete compared with GitHub-hosted runners.
- Docker containers do not match GitHub's fully virtualized runner.

Therefore `act` is useful for workflow syntax, job selection, and dry-run
plumbing. It is **not** suitable for proving authorization, secret isolation,
branch protection, App tokens, or live GitHub API behavior. Use the local
mock/event tests for orchestration, and the repository's dry-run job for the
first real Actions integration.

## Rollout plan in this repository

Credentials are not yet configured as live secrets, so the workflow has not run
against GitHub. When they are available:

1. Keep `CONTRIBUTION_ENABLED` unset until the App secrets and variables are in
   place.
2. Install both private Apps on this repository only and add the App IDs and
   private keys.
3. Enable `CONTRIBUTION_ENABLED=true` with `CONTRIBUTION_DRY_RUN=true`.
4. Run a dry-run clarification on a test issue. Confirm the comment is authored
   by `table-stakes-clarify[bot]`.
5. Confirm `/approve` (latest brief) and `/approve <brief-url>` are accepted only
   from a maintainer and that a changed brief is rejected.
6. Enable implementation only with `CONTRIBUTION_ALLOW_IMPLEMENTATION=true` and
   `CONTRIBUTION_DRY_RUN=false`.
7. Verify unauthorized approvals, changed briefs, duplicate events, bot loops,
   prompt injection, secret redaction, and merge prevention.
8. Run a full issue → brief → approval → PR → review → revision → human merge
   loop on a small change.
9. Only then consider a production dry-run and a one-maintainer pilot.

## Known limitations

- The GitHub OIDC exchange is based on the OpenCode-provided snippet. I did not
  independently verify the endpoint, client ID, or live GitHub App token
  exchange in the current OpenCode docs. Test them before enabling live agents.
- The live OpenCode CLI output format is not verified here. The adapter captures
  stdout as text and assumes the agent emits a brief or review text.
- The live GitHub API client is type-checked and mock-tested but not exercised
  against GitHub in this worktree.
- The implementation harness publishes the branch and pull request, but the
  agent still runs repository checks on the same runner. Those checks are
  token-free and the required CI run on the pull request is authoritative; the
  runner is still shared with the agent process.
- The egress allowlist is a fixed list in the workflow. A model or tool that
  needs another host will fail the run until the list is updated.
- The revision job still checks out the pull request merge ref and gives the
  revision agent the implementation token. It stays disabled until that path is
  redesigned like implementation.
- The review prompt is read-only; the revision prompt uses the implementation
  agent. Both require a maintainer to trigger or approve.
- The automatic implementation job runs in the same workflow run as approval.
  It is not a separate cross-workflow dispatch.
- The minted installation token lasts one hour. The 55-minute job timeout leaves
  little margin for retries before the token expires.
- Approval verification calls the repository collaborator permission endpoint.
  If the clarification App's token is rejected, grant that App the documented
  metadata read access and retest before broadening its write permissions.
