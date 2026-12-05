# Security policy

## Reporting a vulnerability

Please report security issues privately through GitHub's **Security advisories**
for this repository. Do not open a public issue for a vulnerability.

Include:

- what is affected,
- how to reproduce it,
- the impact,
- any suggested fix or mitigation.

We will acknowledge the report, investigate it, and coordinate disclosure.

## Secrets

Do not commit API keys, tokens, cookies, private URLs, `.env` files or customer
data. The repository uses secret scanning in CI, but CI is a backstop, not a
substitute for care. If you suspect a secret was committed, do not rewrite
history yourself; report it privately so the history and credentials can be
handled safely.

## Supported versions

This is a small game repository. Security fixes are applied to the default
branch.
