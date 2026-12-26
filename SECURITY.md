# Security Policy

## Supported versions

Only the latest release on the `main` branch is supported.

## Reporting a vulnerability

Please do not open a public issue for security problems. Report privately to
the maintainer through GitHub (repository Security tab, if enabled, or a
private message to the maintainer). Include steps to reproduce and the impact
you observed. You should receive a response within a reasonable time.

## API keys

This app uses a bring-your-own Gemini API key in a client-side build. Never
commit a real key. For public deployments, use a backend proxy and a
restricted key. If you believe a key has been exposed in this repository,
report it privately immediately.
