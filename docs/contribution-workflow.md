# Issue-first contribution workflow

Table Stakes keeps direct commits restricted: write access and pushes to
protected branches are limited. The open contribution path is an issue. Anyone
can open one, whether it is a bug report, a content suggestion, a UX problem,
or an engineering change. No commit access is needed to start.

An issue is not finished when it is filed. A clarification agent works with the
submitter in the issue thread until the request is clear enough for a different
agent to implement without guessing. A maintainer must then approve that exact
brief. Once approval is recorded, a separate implementation agent starts
automatically in the same workflow run. Changes still land through a reviewed
pull request, and only a maintainer merges.

## What the submitter does

- Open an issue with the bug or feature template.
- Describe the problem in your own words. An incomplete first draft is fine.
- Answer the clarification agent's questions. If you do not know something, say
  so.
- Add evidence when you have it: steps to reproduce, browser and device, seed,
  screenshots, console errors, or the part of the game you mean.
- Keep secrets and real customer data out of the issue. Report vulnerabilities
  privately as described in [`SECURITY.md`](../SECURITY.md).

## What the clarification agent does

- Read the issue and restate the request to check that it has understood it.
- Ask focused questions, one round at a time, instead of asking for a full
  specification up front.
- Respect the guest round limit, but let maintainer replies continue the thread
  after it. Maintainer-triggered rounds have a separate safety cap of 20 by
  default; a manual clarification dispatch bypasses both caps.
- Help the submitter turn a vague suggestion into something testable: expected
  behaviour, scope, boundaries, and how a reviewer will know it is done.
- Distinguish a bug from a design change, and a requirement from a preference.
  If the answer depends on a product, security, or policy decision, surface it
  for a human maintainer rather than deciding it.
- Summarise the agreed answers in the issue so the issue is the source of
  truth, not a long back-and-forth.
- Finish when another agent could implement the change from the issue alone.

The clarification agent does not implement, approve, or merge the change.

## Approval is separate from clarification

When the clarification agent posts an implementation brief, the issue moves to
“ready for approval”. It is not approved. A maintainer must review the brief and
comment either `/approve` to approve the latest brief, or the explicit form:

```text
/approve https://github.com/OWNER/REPO/issues/123#issuecomment-456789
```

Approval is bound to the brief comment it resolves to, its SHA-256, the approver,
the timestamp, and the base commit. If the brief or an approval-sensitive comment
changes, the approval is invalidated and a maintainer must approve again.

Clarification alone never authorizes implementation.

## When an issue is ready

An issue is implementation-ready when a new agent can read it without the
original conversation and answer these questions:

- What is the problem or opportunity?
- What should happen instead, and for whom?
- How can the current behaviour be reproduced or observed? (bugs)
- What is in scope, and what is explicitly out of scope?
- What are the acceptance criteria?
- Which screens, flows, files, or systems are likely affected?
- What tests, checks, or documentation need to change?
- Are there privacy, security, accessibility, or compatibility constraints?
- What evidence or examples can the agent use? (links, screenshots, seed, data
  shape)

If an answer is unknown and cannot be discovered, the issue should say so. An
explicit unknown is better than a silent guess.

## What the implementation agent does

- Start only from a valid approval record. The approval authorizes one
  implementation run from the approved brief snapshot. The approval job starts
  this run automatically after recording the approval.
- Read the issue and its final summary before changing code. Read
  [`README.md`](../README.md), the relevant part of [`docs/`](README.md), and
  [`AGENTS.md`](../AGENTS.md).
- Create a branch from `main`; do not commit directly to `main`.
- Implement the smallest change that satisfies the issue's acceptance criteria.
- Add or update tests and player-facing documentation when behaviour changes.
- Push the `agent/*` branch and open a draft pull request as soon as the first
  change compiles, before the full check suite. Continue on the draft as checks
  pass; this preserves work if the run reaches its time budget.
- Use `npm run check:quick` while iterating, run `npm run check` once before
  the pull request is ready, and use `npm run smoke:fast` when the browser flow
  changed. CI runs the full gate and e2e checks again.
- Open a pull request that links the issue, the approval record, and the checks
  that ran.
- If implementation reveals a missing requirement, ask in the issue instead of
  inventing one. Do not silently expand the approved brief.

## Review and revision

A maintainer reviews the pull request against the approved brief. A
changes-requested review or an explicit revision comment starts a separate
revision run. The revision agent addresses only maintainer-authored comments,
pushes to the same branch, re-runs the checks, and asks for re-review. It does not
approve or merge.

A review comment is not a merge. A human maintainer makes the final decision.

## What a human maintainer does

- Answer product, security, or policy questions that the clarification agent
  should not decide.
- Approve the implementation brief after reading it.
- Review the pull request and its checks.
- Request changes in the PR when the implementation does not match the brief.
- Merge only when the PR is ready. Agents do not merge.
- Follow the branch-protection and review rules in
  [`CONTRIBUTING.md`](../CONTRIBUTING.md), including human review for
  security-sensitive changes.

## A small example

A submitter writes: "The team focus screen is hard to use on my phone." The
clarification agent asks which screen they mean, what they were trying to do,
their device, and whether the problem is layout, tap targets, or wording. The
submitter replies with a screenshot and says the commit action is below the
fold. The agent records the agreed detail in the issue: on a 390×844 viewport
the confirm action must be reachable without horizontal scrolling; the existing
keyboard flow must not change; the change needs a mobile check. Another agent
can now implement and verify that without interviewing the submitter again.

## Why this shape

The workflow keeps the public entry point open without opening the repository
to unreviewed commits. The approval snapshot and separate implementation run
make the authorization boundary auditable. Implementing agents get a single,
stable brief; reviewers get a place to check that the change matches the
request; and only a maintainer can merge.

The implemented scaffold lives in `scripts/contribution/` and
`.github/workflows/contribution-agent.yml`. It is dry-run by default and
disabled until `CONTRIBUTION_ENABLED=true`. See
[`agent-operations.md`](agent-operations.md) for the architecture, credentials,
model configuration, local tests, and `nektos/act` limitations.
