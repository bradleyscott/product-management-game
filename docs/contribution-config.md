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

# GitHub App IDs. App IDs are public configuration, not secrets.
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
CONTRIBUTION_MAX_RUNTIME_MINUTES=30
```

## Repository secrets

```text
CLARIFY_APP_PRIVATE_KEY     # clarification App .pem, including BEGIN/END lines
IMPLEMENT_APP_PRIVATE_KEY   # implementation App .pem, including BEGIN/END lines
```

If a key leaks or must be replaced, follow
[Rotating an App key](#rotating-an-app-key).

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

## Rotating an App key

Use this procedure when a private key leaks or must be replaced. The App ID,
the secret names and the workflow do not change. Only the private key material
changes.

| App            | Secret to replace           |
| -------------- | --------------------------- |
| Clarification  | `CLARIFY_APP_PRIVATE_KEY`   |
| Implementation | `IMPLEMENT_APP_PRIVATE_KEY` |

Only the GitHub App owner and repository owners who can manage that App may
rotate keys. Do not delegate key generation to general contributors or
non-admin collaborators.

A GitHub App can have more than one active private key, so routine rotation does
not need the workflow to be taken down.

### Suspected leak

1. Revoke the old key in the App's "Private keys" settings immediately. Do not
   leave a known-compromised key valid while testing a replacement.
2. Generate a new private key in the same App settings.
3. Replace the repository secret for the affected App with the new `.pem`,
   keeping the same secret name.
4. Verify the new key as described below.

### Routine rotation

1. Generate a new private key in the App settings.
2. Replace the repository secret for the affected App with the new `.pem`,
   keeping the same secret name.
3. Verify the new key as described below.
4. Only after the dry run passes, revoke the old key in the App's "Private keys"
   settings.

### Verifying the new key

Verification is one normal `Contribution agent` workflow run with
`CONTRIBUTION_ENABLED=true` and `CONTRIBUTION_DRY_RUN=true`, triggered by a
comment on a test issue. A live model run is not required. Verification passes
only when both of these happen:

- The "Mint contribution App tokens" step succeeds.
- The job posts a `[dry-run]` comment authored by
  `table-stakes-clarify[bot]`.

Record the rotation date and the person who performed it in an internal
operations note. Never record the key itself, and never paste a key into an
issue or pull request. The old key is deleted in the App's "Private keys"
settings.
