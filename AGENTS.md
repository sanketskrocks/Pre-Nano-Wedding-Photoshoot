# Maintainer notes for AI-assisted work

This file helps AI coding agents (including Codex) maintain this repository
consistently.

## Project

Client-side React + TypeScript + Vite app that generates AI pre-wedding
photoshoot concepts from one photo, a scene and an outfit direction.
100% free, no signup/key/payment: face-matched mode uses a chain of
free Hugging Face Spaces (FireRed-Image-Edit-1.0-Fast both-faces edit
first — base64 in/out, portrait-normalised input — then FLUX.2 [klein]
9B, DreamO, Qwen-Image-Edit-2511-Fast, PuLID-FLUX, then PuLID-SDXL /
PhotoMaker V2 batch fill; anonymous Gradio queue API); concept-only mode
uses Pollinations text-to-image (faces NOT matched, always labelled);
instant preview uses placeholder cards.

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
- Identity models preserve ONE identity (largest/clearest face); only
  the FireRed/Qwen edit steps can keep both faces, best-effort. Never claim both
  couple faces are matched as a guarantee. Concept frames must stay
  labelled "faces not matched"; preview cards stay labelled PREVIEW.
- Per-frame prompts keep faces frontal/three-quarter (never profile).
  Prompt craft lives in `lib/prompt.ts` (shot-plan variation, physical
  action staging, skin/colour realism, partner differentiation,
  catalogue-copy restraint) feeding a structured FrameBrief;
  per-provider precise prompts (FireRed/Qwen keep-unchanged +
  change-only, klein <=130-word prose, DreamO/PuLID descriptive)
  + expanded negatives in `lib/identity.ts`, word budgets tested.
  Couple composition is user-stated (Woman+Man default / Woman+Woman /
  Man+Man selector) and injected as exact Person 1/Person 2
  instructions into every provider prompt — never conditional wording
  (live 2026-12-29 gender flip). Never reintroduce oversaturation /
  soft-focus / glowing-skin language into prompts or catalogue copy.
  DreamO's preprocessing face-crop gallery must never be shown as a frame.
- The photo is uploaded only in face-matched mode, only after the
  consent checkbox, only to the identity Space. Concept/preview modes
  never upload it.
- Anonymous ZeroGPU quota is ~2 GPU-min/day per visitor IP (resets
  ~24h); a bare SSE error/null is a quota refusal. Surface it honestly,
  keep partial frames, and keep the provider fallback chain working.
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
