# Pre-Nano Wedding Photoshoot

[![CI](https://github.com/sanketskrocks/Pre-Nano-Wedding-Photoshoot/actions/workflows/ci.yml/badge.svg)](https://github.com/sanketskrocks/Pre-Nano-Wedding-Photoshoot/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff.svg)](https://vite.dev/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

An open-source AI concept tool for couples and wedding photographers: upload
one reference photo of a couple, choose a scene and outfit direction, and
generate four cohesive, cinematic 9:16 pre-wedding photoshoot concepts.

Built for fast visual exploration before a real shoot — mood, location,
outfit and pose direction in minutes, instead of expensive trial shoots or
generic stock references.

**▶ Live demo: https://sanketskrocks.github.io/Pre-Nano-Wedding-Photoshoot/**
— opens in Demo mode (placeholder concept cards, no API key, nothing leaves
your browser). To generate real frames right there, paste your own free
Gemini API key into the app: it stays in your browser tab session only
(sessionStorage, cleared when the tab closes) and is sent nowhere except
Google's Gemini API. No key is included in this site or repository.

![Demo-mode contact sheet: four clearly labelled DEMO placeholder concept cards for a cinematic twilight sparkler scene](docs/demo-contact-sheet.svg)

*Above: a contact sheet exported from Demo mode — placeholder concept
cards, no API key. With a Gemini API key and a reference photo, the same
four frames are generated as real photorealistic images and export the
same way.*

## Why this exists

Pre-wedding shoots are planned from scattered references, and couples often
cannot visualise themselves in a concept until the shoot day. This project
turns one reference photo into a consistent set of concept frames with a
locked lighting/style direction, so couples and photographers can agree on a
look before booking locations, outfits and crew.

## Features

- **Demo mode** — explore the full UI with clearly labelled placeholder
  concept cards. No API key, no photo upload. Deep-link: `?demo=1`.
  Without a configured key the app starts here instead of failing.
- Upload one couple reference photo; identity is locked across the set
- 24 curated scenes (including an Indian regional pack: Haldi, Mehndi,
  Sangeet, temple and palace editorial) and 21 outfit directions, kept
  consistent across frames
- Four generated variations per run, 9:16 portrait, randomised candid poses
- Locked colour, mood and cinematic lighting direction across variations
- Regenerate a single frame without redoing the whole set
- **Contact-sheet download** — all frames composed into one labelled PNG
- **Prompt transparency** — view and copy the exact prompt behind each frame
- **Concept brief export** — a Markdown brief (scene, outfit, shot list,
  prompts) a photographer can shoot from; labelled DEMO for demo sets
- **Favourites** — save scene+outfit combinations locally, re-apply in one tap
- Full-screen preview, keyboard accessible (Escape to close)
- **Bring your own key in the browser** — paste a free Gemini API key on
  the live demo to generate real frames; kept in sessionStorage for the
  tab session only, never stored permanently or sent anywhere except
  Google's API
- Friendly setup guidance when no API key is configured
- Unit-tested prompt construction, layout maths and demo generation

## Quick start

### Just look around (no key needed)

Open the [live demo](https://sanketskrocks.github.io/Pre-Nano-Wedding-Photoshoot/)
— it starts in Demo mode. Or run it locally:

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:3000). With no API key the
app starts in **Demo mode**: pick a scene and outfit, generate a demo set,
preview frames, and download the contact sheet. Or open
`http://localhost:3000/?demo=1` for a pre-loaded demo set.

### Generate real frames (bring your own key)

Get a free [Gemini API key](https://aistudio.google.com/apikey), then either:

**On the live demo** — open the
[live demo](https://sanketskrocks.github.io/Pre-Nano-Wedding-Photoshoot/),
paste your key into the **Your Gemini API key** panel and tap
**Save for this session**. Demo mode switches off; upload a reference
photo, pick a scene and outfit, and generate. The key is kept in
sessionStorage for that browser tab only and cleared when you close it.

**Locally** — prerequisites: Node.js 20+ and the same free key.

```bash
npm install
cp .env.example .env.local
# Edit .env.local and set GEMINI_API_KEY
npm run dev
```

Then upload a reference photo, switch Demo mode off, and generate. (You can
also paste a key into the panel locally; it overrides the `.env` key for
that tab session.)

### Scripts

```bash
npm run dev        # start the dev server
npm run typecheck  # TypeScript check
npm test           # unit tests (Vitest)
npm run build      # production build
npm run preview    # preview the production build
```

## How it works

1. The user uploads a reference photo in the browser (or skips this in
   Demo mode).
2. The user selects a scene and an outfit direction from `constants.ts`.
3. `lib/prompt.ts` builds a structured prompt per frame: shared set
   instructions lock style, scene and outfit; each frame adds a distinct
   pose direction.
4. The prompt and reference image are sent to Google's Gemini image model
   via `services/geminiService.ts`, four frames in parallel.
5. Frames can be previewed, downloaded individually, regenerated one at a
   time, or composed into a single contact-sheet PNG
   (`lib/contactSheet.ts`).

In Demo mode step 4 is replaced by `lib/demo.ts`, which renders clearly
labelled placeholder concept cards locally — nothing leaves the browser.

## Architecture

```
App.tsx                  state, generation flow, demo/contact-sheet wiring
components/              upload, scene/outfit selectors, grid, modal, panels
constants.ts             scene + outfit catalogue (content, not code)
lib/prompt.ts            prompt construction + pose picking (pure, tested)
lib/demo.ts              DEMO placeholder cards (pure, tested)
lib/contactSheet.ts      contact-sheet layout maths + canvas composition
lib/filenames.ts         download filename sanitisation (pure, tested)
lib/favourites.ts        favourite combos + storage parsing (pure, tested)
lib/brief.ts             concept-brief Markdown builder (pure, tested)
lib/apiKey.ts            bring-your-own-key validation/masking (pure, tested)
services/geminiService.ts  Gemini API client, lazy init, friendly key errors
tests/                   Vitest unit tests for everything in lib/
```

Pure logic lives in `lib/` and is unit-tested; components stay presentational
where possible. See `AGENTS.md` for maintainer/agent workflow notes.

## Privacy and API-key safety

- Bring your own Gemini API key. No key is included in this repository
  or in the live demo build.
- A key you paste into the app is kept in sessionStorage for that browser
  tab only, is cleared when the tab closes, and is sent nowhere except
  Google's Gemini API. It is never logged. Still, treat it like a
  password: never share it, and only paste it on sites you trust —
  anyone with the key can use your quota. Prefer a restricted key.
- A key baked into a build via `.env.local` can be seen by anyone who can
  load that build, so only do that for local use.
- For a public deployment, put the model call behind your own backend proxy
  so the key never reaches the browser. This is on the roadmap.
- Your reference photo is sent only to the Gemini API you configured; the
  app itself stores nothing. Demo mode sends nothing anywhere.
- Only upload photos of people who have consented to this use. Generated
  images are concepts, not photographs of real events.

## Project status

Early-stage and actively maintained by its primary maintainer. v0.4.0 adds
bring-your-own-key real generation on the live demo (session-only key);
v0.3.x added the live GitHub Pages demo, the Indian regional scene pack,
prompt transparency, concept-brief export and favourites. See
`CHANGELOG.md` for releases and [`docs/ROADMAP.md`](docs/ROADMAP.md) for
what is next.

## Roadmap

Highlights — full list in [`docs/ROADMAP.md`](docs/ROADMAP.md):

- Backend proxy example so public demos never expose API keys
- Prompt editing before running (view/copy shipped in v0.3.0)
- Destination scene packs with local photographers
- Hindi-first localisation

## Contributing

Contributions are welcome — new scene/outfit packs, prompt improvements, UI
fixes and documentation. Please read `CONTRIBUTING.md` first, and open an
issue before large changes so we can agree on direction. Good first issues
are labelled in the issue tracker.

## Security

Please do not open public issues for security problems. See `SECURITY.md`.

## License

MIT — see `LICENSE`.
