# Security Policy

## Supported versions

Only the latest release on the `main` branch is supported.

## Reporting a vulnerability

Please do not open a public issue for security problems. Report privately
to the maintainer through GitHub (repository Security tab, if enabled, or
a private message to the maintainer). Include steps to reproduce and the
impact you observed. You should receive a response within a reasonable time.

## Privacy and third-party services

This app has no accounts, keys or payment. In face-matched mode the
user's photo is uploaded from their browser to a free Hugging Face Space
(DreamO by ByteDance, Qwen-Image-Edit-2511-Fast by linoyts, PuLID-FLUX / PuLID by yanze, or PhotoMaker V2 by TencentARC) only after explicit consent in the UI, which names those
Spaces. Fallback may upload it to more than one of them in a single run. In concept/preview modes the photo never leaves the browser; concept
prompts go to Pollinations. Never commit photos of real people, secrets,
or `.env` files to this repository.
