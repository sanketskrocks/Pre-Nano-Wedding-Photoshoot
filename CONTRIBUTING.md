# Contributing

Thanks for helping improve Pre-Nano Wedding Photoshoot.

## Before you start

- For bugs, open a bug report with steps to reproduce.
- For new scenes, outfits or features, open a feature request first so the
  direction can be agreed before code is written.
- Keep changes focused: one idea per pull request.

## Local setup

```bash
npm install
npm run dev
```

No keys or environment setup: generation uses free public services
(DreamO / Qwen-Image-Edit / PuLID Hugging Face Spaces for face
matching, Pollinations for concept-only frames).

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Make your change.
3. Run `npm run typecheck` and `npm run build`.
4. Describe what changed, why, and how you tested it. Add screenshots for UI
   changes.
5. Do not commit secrets, `.env` files, or photos of real people without
   their consent. Never present concept-only frames as face-matched.

## Scene and outfit packs

Scene and outfit directions live in `constants.ts`. A good pack includes a
clear scene description, a style/lighting lock, and pose directions that keep
faces visible and natural. Avoid copying another photographer's copyrighted
work or a living artist's signature style by name.

## Code style

- TypeScript, React function components.
- Match the existing formatting and naming.
- Prefer small, readable components over clever abstractions.
