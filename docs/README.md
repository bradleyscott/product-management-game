# Docs

The playable restaurant sprint is described in the root [`README.md`](../README.md).
The balance harness and its current output are in [`sim-report.md`](../sim-report.md).

The three long-form files in [`history/`](history/) are design history from
the original retail slice. They are kept for context, not as a description of
the current build:

- [`history/design.md`](history/design.md) — the original pitch, loop and cast.
- [`history/slice.md`](history/slice.md) — the original vertical-slice spec and simulator results.
- [`history/day-loop.md`](history/day-loop.md) — the original day-loop design.

## Project process

[`contribution-workflow.md`](contribution-workflow.md) describes how an issue
becomes an implementation-ready change: anyone can open an issue, a
clarification agent works with the submitter, a maintainer approves the exact
brief, and a separate implementation agent picks it up.

[`agent-operations.md`](agent-operations.md) covers the implemented scaffold,
roles, labels, credentials, local tests and `nektos/act` limitations.
[`contribution-config.md`](contribution-config.md) contains the example
repository variables, including the verified role model choices.

## Screenshots

`npm run screenshots` rebuilds every image in [`screenshots/`](screenshots/) from
the current build: character select, company brief, Dana’s briefing, the office,
a conversation, team focus, the ending and mobile.
