# Maintainer notes for AI-assisted work

This file helps AI coding agents (including Codex) maintain this repository
consistently.

## Project

Client-side React + TypeScript + Vite app that generates AI pre-wedding
photoshoot concepts from a couple reference photo, a scene and an outfit
direction, using Google's Gemini image model.

## Commands

- Install: `npm install`
- Dev: `npm run dev`
- Typecheck: `npm run typecheck`
- Build: `npm run build`

Always run typecheck and build before proposing a change as done.

## Rules

- Never commit API keys, `.env` files, or photos of real people.
- Keep the bring-your-own-key model; warn clearly about client-side key
  exposure in docs.
- Scene/outfit content lives in `constants.ts`; keep pose directions natural,
  faces visible, and style locks consistent across a set.
- Do not copy a living artist's signature style by name in prompts.
- Prefer small, focused changes with a clear PR description.
- Update `CHANGELOG.md` for user-visible changes.

## Review checklist

- [ ] Typecheck and build pass
- [ ] No secrets or personal photos added
- [ ] README/docs updated if behaviour changed
- [ ] Screenshots included for UI changes
