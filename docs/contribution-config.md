# Contribution agent configuration

Add the values in the first block as GitHub repository **variables**. Add the
private keys in the second block as repository **secrets**. Do not commit a real
key. Model IDs were verified against the OpenCode Console catalogue on
2026-12-05; run `opencode models` in your workspace before relying on them.

## Repository variables

```dotenv
CONTRIBUTION_ENABLED=false
CONTRIBUTION_DRY_RUN=true
CONTRIBUTION_ALLOW_IMPLEMENTATION=false
CONTRIBUTION_ALLOW_REVISION=false

# Optional. When empty, repository write/maintain/admin permission from the
# GitHub API is enough to approve.
CONTRIBUTION_MAINTAINERS=maintainer-login

# Optional override. The workflow derives both App bot logins from the minted
# tokens, so normally leave this unset.
# CONTRIBUTION_TRUSTED_BOTS=table-stakes-clarify[bot],table-stakes-implement[bot]

# GitHub App IDs. App IDs are public configuration, not secrets. The token
# action receives them as its client-id input, which accepts the numeric App ID
# or the App's Client ID.
CLARIFY_APP_ID=replace-with-clarification-app-id
IMPLEMENT_APP_ID=replace-with-implementation-app-id

# Balanced starting point:
# - cheap clarification
# - cheap open-weight first-pass implementation
# - stronger independent review and escalation
CONTRIBUTION_MODEL_CLARIFY=opencode/claude-haiku-5-5
CONTRIBUTION_MODEL_IMPLEMENT=opencode/deepseek-v4.1-flash
CONTRIBUTION_MODEL_REVIEW=opencode/claude-sonnet-5-5

# OpenCode OIDC client ID. Use a variable unless OpenCode says it is sensitive,
# in which case add it as a secret with the same name.
OPENCODE_CLIENT_ID=replace-with-opencode-client-id

CONTRIBUTION_MAX_CLARIFY_ROUNDS=3
CONTRIBUTION_MAX_REVISION_ROUNDS=3
# Implementation/revision agent budget in minutes. The job cap is 55 minutes.
CONTRIBUTION_MAX_RUNTIME_MINUTES=45
```

Create these labels in the repository:

- `contribution:clarify` — admission for an external issue. A maintainer applies
  it to start the clarification bot.
- `contribution:blocked` — automation stopped and needs a maintainer.
- The phase labels used by the state machine, for example
  `contribution:clarifying`, `contribution:ready-for-approval` and
  `contribution:approved`.

The `.github/workflows/issue-triage.yml` workflow mentions
`CONTRIBUTION_MAINTAINERS` when an external issue is opened. If the variable is
empty it mentions the repository owner.

## Repository secrets

```text
CLARIFY_APP_PRIVATE_KEY     # clarification App .pem, including BEGIN/END lines
IMPLEMENT_APP_PRIVATE_KEY   # implementation App .pem, including BEGIN/END lines
```

Both Apps must be private and installed on this repository only, with these
repository permissions:

| App            | Permissions                                                                     |
| -------------- | ------------------------------------------------------------------------------- |
| Clarification  | Metadata read, Contents read, Issues read/write                                 |
| Implementation | Metadata read, Contents read/write, Issues read/write, Pull requests read/write |

The workflow mints tokens for both Apps in every job through
`.github/actions/contribution-tokens`. The repository `GITHUB_TOKEN` stays
read-only. Installation tokens expire after one hour and are revoked when the
job finishes.

For local replay only, add `CONTRIBUTION_GITHUB_MOCK=true` and a placeholder
`GITHUB_TOKEN=mock`. That mode never calls GitHub and never writes externally.

The live workflow does not need an `OPENCODE_API_KEY` secret. `.github/actions/opencode-auth`
exchanges a GitHub Actions OIDC token for a short-lived OpenCode token and writes
it to `GITHUB_ENV` only inside the job.
