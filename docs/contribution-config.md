# Contribution agent configuration

Copy these values into GitHub repository variables. Do not commit a real key.
Model IDs were verified against the OpenCode Console catalogue on 2026-12-05;
run `opencode models` in your workspace before relying on them.

```dotenv
CONTRIBUTION_ENABLED=false
CONTRIBUTION_DRY_RUN=true
CONTRIBUTION_ALLOW_IMPLEMENTATION=false
CONTRIBUTION_ALLOW_REVISION=false

# Maintainers who may run /approve. Use logins or a team integration later.
CONTRIBUTION_MAINTAINERS=maintainer-login

# The bot identity that posts briefs and approval records.
CONTRIBUTION_TRUSTED_BOTS=github-actions[bot]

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

For local replay only, add `CONTRIBUTION_GITHUB_MOCK=true` and a placeholder
`GITHUB_TOKEN=mock`. That mode never calls GitHub and never writes externally.

The live workflow does not need an `OPENCODE_API_KEY` secret. `.github/actions/opencode-auth`
exchanges a GitHub Actions OIDC token for a short-lived OpenCode token and writes
it to `GITHUB_ENV` only inside the job.
