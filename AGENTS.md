# Maintainer notes for AI-assisted work

This file helps AI coding agents (including Codex) maintain this repository
consistently.

## Project

Client-side React + TypeScript + Vite app that generates AI pre-wedding
photoshoot concepts from one photo, a scene and an outfit direction.
100% free, no signup/key/payment: face-matched mode uses free Hugging
Face identity Spaces (PuLID first, PhotoMaker V2 fallback, anonymous
Gradio queue API); concept-only mode uses Pollinations text-to-image
(faces NOT matched, always labelled); instant preview uses placeholder
cards.

## Commands

- Install: `npm install`
- Dev: `npm run dev`
- Typecheck: `npm run typecheck`
- Test: `npm test` (Vitest, pure logic in `lib/`)
- Build: `npm run build`

Always run typecheck, tests and build before proposing a change as done.

## Rules

- Never commit secrets, `.env` files, or photos of real people.
- No keys, signup or payment for generation — ever. Free means free.
- Face-matched mode preserves ONE identity (largest/clearest face);
  never claim both couple faces are matched. Concept frames must stay
  labelled "faces not matched"; preview cards stay labelled PREVIEW.
- The photo is uploaded only in face-matched mode, only after the
  consent checkbox, only to the identity Space. Concept/preview modes
  never upload it.
- Anonymous ZeroGPU quota is tiny; surface quota errors honestly and
  keep the provider fallback chain working.
- Pure logic lives in `lib/` (prompt building, provider payloads,
  retry parsing, queue, contact-sheet layout, filenames, preview
  cards) and must stay unit-tested in `tests/`.
- Scene/outfit content lives in `constants.ts`; keep pose directions natural,
  faces visible, and style locks consistent across a set.
- Do not copy a living artist's signature style by name in prompts.
- Prefer small, focused changes with a clear PR description.
- Update `CHANGELOG.md` for user-visible changes.

## Review checklist

- [ ] Typecheck, tests and build pass
- [ ] No secrets or personal photos added
- [ ] README/docs updated if behaviour changed
- [ ] Screenshots included for UI changes
