# Maintainer notes for AI-assisted work

This file helps AI coding agents (including Codex) maintain this repository
consistently.

## Project

Client-side React + TypeScript + Vite app that generates AI pre-wedding
photoshoot concepts from one photo, a scene and an outfit direction.
100% free, no signup/key/payment: face-matched mode uses ONE free
quality engine, ONE frame at a time — Qwen-Image-Edit-2511-Fast
(linoyts Space, anonymous Gradio queue API). FireRed (v0.9.7) was
rejected live 2026-12-31: quality worst, faces not matching. No
fallback chain: mixed engines made faces inconsistent between frames
(live 2026-12-29 gender flip). Concept-only mode uses
Pollinations text-to-image (faces NOT matched, always labelled);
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
- Qwen edits from the whole photo aiming for an exact replica of both faces,
  best-effort. Never claim both
  couple faces are matched as a guarantee. Concept frames must stay
  labelled "faces not matched"; preview cards stay labelled PREVIEW.
- Per-frame prompts keep faces frontal/three-quarter (never profile).
  Prompt craft lives in `lib/prompt.ts` (shot-plan variation, physical
  action staging, skin/colour realism, partner differentiation,
  catalogue-copy restraint) feeding a structured FrameBrief;
  precise Qwen prompt (identity source + keep-unchanged + change-only +
  avoid list) in `lib/identity.ts`, word budget tested.
  Couple composition is user-stated (Woman+Man default / Woman+Woman /
  Man+Man selector) and injected as exact Person 1/Person 2
  instructions into every provider prompt — never conditional wording
  (live 2026-12-29 gender flip). Never reintroduce oversaturation /
  soft-focus / glowing-skin language into prompts or catalogue copy.
- The photo is uploaded (portrait-normalised 768x1152, Gradio
  /upload) only in face-matched mode, only after the consent
  checkbox, only to the identity Space. Qwen GPU duration ~60s/frame
  against ~120s/day anon quota = ONE frame at a time, ~2/day;
  4-frame sets returned 0 frames on quota 2026-12-29/30 — never
  reintroduce multi-frame face sets. Regenerate walks the shot plan
  (pickPoseAt). Concept/preview modes never upload it.
- Anonymous ZeroGPU quota is ~2 GPU-min/day per visitor IP (resets
  ~24h); a bare SSE error/null is a quota refusal. Surface it honestly
  (about 2 quality frames/day), stop — never substitute another
  engine or random faces. One engine, one frame at a time, always.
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
