# Pre-Nano Wedding Photoshoot

[![CI](https://github.com/sanketskrocks/Pre-Nano-Wedding-Photoshoot/actions/workflows/ci.yml/badge.svg)](https://github.com/sanketskrocks/Pre-Nano-Wedding-Photoshoot/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff.svg)](https://vite.dev/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

**100% free AI pre-wedding photoshoot generator — no signup, no key, no
payment.** Upload one clear photo, choose a scene and outfit direction,
and generate four cinematic 9:16 concept frames with the **main face
matched to your photo** by a free identity model.

**▶ Try it live: https://sanketskrocks.github.io/Pre-Nano-Wedding-Photoshoot/**
— upload a photo, pick Haldi + Haldi Yellow, tap generate. That's it.

![Instant-preview contact sheet: four clearly labelled PREVIEW placeholder concept cards](docs/demo-contact-sheet.svg)

*Above: instant-preview placeholder cards. Face-matched mode generates
real frames with your main face preserved, and exports the same way.*

## How face matching works (honestly)

- **Face-matched mode (default)** sends your photo + one prompt per
  frame to a chain of free Hugging Face Spaces, best realism first:
  [DreamO](https://huggingface.co/spaces/ByteDance/DreamO) (ByteDance,
  FLUX identity model) → [Qwen-Image-Edit-2511-Fast](https://huggingface.co/spaces/linoyts/Qwen-Image-Edit-2511-Fast)
  (image edit) → [PuLID-FLUX](https://huggingface.co/spaces/yanze/PuLID-FLUX)
  → [PuLID](https://huggingface.co/spaces/yanze/PuLID) /
  [PhotoMaker V2](https://huggingface.co/spaces/TencentARC/PhotoMaker-V2)
  as last-resort batch fill. No account, key or payment; the app calls
  their anonymous Gradio queue API from your browser.
- Identity models preserve **one identity: the largest, clearest face**
  in your photo; the partner is AI-generated. The Qwen edit step works
  from the whole photo and can keep **both faces**, best-effort. We
  never guarantee both faces exact — no free model can promise that.
- Prompts keep both faces front-facing (never profile) with a
  photorealism block and anti-waxy negative, after the earlier SDXL
  engine was rejected for plastic-looking skin.

## Scene preset previews (v0.9.0)

Each of the 24 scene preset cards carries a real sample reference
thumbnail — an AI-generated Indian-couple frame in that scene's light,
location and wardrobe direction — so you know what result you are
choosing before you generate. They are labelled **"Sample preview"**
in the UI: indicative only, not user results and not a promise of an
identical frame; your set is generated from your photo, scene and
outfit. Thumbnails ship embedded with the app as per-scene
base64 data-URI modules (`lib/sceneImages/`, lazy-loaded when a card
nears the viewport so the initial bundle stays light, gradient
fallback while loading/offline) — embedded as text because the
release pipeline pushes UTF-8 snapshots only; generation prompts and seeds are listed in
[`docs/SCENE-REFERENCES.md`](docs/SCENE-REFERENCES.md).

## Studio interface (v0.8.0)

A dark, canvas-first studio in the language of modern AI generation
tools: slim top bar, left control rail (engine switch, reference
photo, 24 visual scene preset cards, outfit chips, favourites), a
sticky composer bar with the Generate action, and a gallery canvas
with hover actions, shimmer generation states, lightbox, prompt
sheet, contact-sheet/brief export and a session history strip.
Hand-written CSS design system (`index.css`), no framework, no new
dependencies; mobile-first with a scrolling preset rail and sticky
bottom composer.

## Prompt system (v0.7.0)

Generation quality is mostly prompt craft, so prompts are built like a
photographer's shot list (`lib/prompt.ts`, unit-tested):

- **Shot variation** — frame 1 is an 85mm chest-up close portrait,
  frame 2 a 50mm waist-up action shot, frame 3 a 35mm wide
  environmental shot, frame 4 a 70mm intimate off-centre shot. No two
  frames share framing.
- **Physical action staging** — captions become visible beats:
  turmeric paste smearing a cheek with the brass bowl in hand,
  marigold petals frozen mid-air, fabric swinging mid-twirl. One
  simple hand action per frame for correct anatomy.
- **Skin and expression realism** — visible pores, natural shine,
  individual hair strands, candid mid-laugh expressions; never a
  stiff posed grin or beauty-filter skin.
- **Colour restraint** — true-to-life RAW grade. Oversaturation
  language ("deeply saturated", "glowing skin", "soft focus") is
  stripped from catalogue copy before it reaches a model, and the
  negative prompt names oversaturated/HDR/twin-clone failure modes.
- **Partner differentiation** — the AI partner is described as a
  clearly different person with a different hairstyle, so the model
  stops cloning the main identity onto them.
- **Per-provider variants** — DreamO/PuLID-FLUX identity wording,
  Qwen instruction-style edit wording, compact keyword prompt for the
  SDXL batch tail, generic-couple prompt for concept mode. The prompt
  viewer shows the exact frame prompt.
- The Spaces run on Hugging Face ZeroGPU: anonymous quota is about
  **2 GPU-minutes/day per visitor**, resetting roughly 24 hours after
  first use. If a service refuses mid-set, the app moves to the next
  one for the remaining frames and keeps finished frames — partial
  results are shown, never silently replaced with random faces.

## Modes

| Mode | Cost | Faces | Speed |
| --- | --- | --- | --- |
| **Face-matched** (default) | Free, no signup/key | Main face matched (both faces on Qwen edit step) | ~30s/frame, ~2 GPU-min/day quota |
| **Concept only** | Free, no signup/key | Generic AI people — **not matched** | ~1 image / 45s, small watermark, 432×768 |
| **Instant preview** | Free | Placeholder cards | Instant |

Concept-only mode uses [Pollinations](https://pollinations.ai) free
text-to-image. Your photo is **never uploaded** in concept or preview
mode. In face-matched mode your photo is uploaded to the Hugging Face
Space only to generate your frames, after you tick the permission box.

## Features

- **Face-matched generation** from one photo — exact main-face identity,
  free, in the browser
- 24 curated scenes (including an Indian regional pack: Haldi, Mehndi,
  Sangeet, temple and palace editorial) and 21 outfit directions
- Four 9:16 variations per run, candid poses, consistent scene/outfit/
  lighting direction
- Regenerate or retry a single frame; cancel a running generation
- Live progress: queue state, free-limit countdowns, honest errors
- **Contact-sheet download** — all frames in one labelled PNG
- **Prompt transparency** — view/copy the exact prompt behind each frame
- **Concept brief export** — Markdown brief a photographer can shoot from
- **Favourites** — save scene+outfit combinations locally
- Full-screen preview, keyboard accessible

## Quick start

Open the [live app](https://sanketskrocks.github.io/Pre-Nano-Wedding-Photoshoot/)
and generate. Or run locally — no keys or environment setup at all:

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:3000).

### Scripts

```bash
npm run dev        # start the dev server
npm run typecheck  # TypeScript check
npm test           # unit tests (Vitest)
npm run build      # production build
npm run preview    # preview the production build
```

## How it works

1. You upload one clear photo and tick the permission box (face mode).
2. You select a scene and outfit from `constants.ts`.
3. `lib/prompt.ts` builds the prompt: shared instructions lock scene,
   outfit and lighting; poses vary across the set.
4. Face mode: `services/identityService.ts` uploads the photo to
   DreamO and generates one frame per call (varied seed/pose). On a
   quota refusal it hands the remaining frames to Qwen Image Edit,
   then PuLID-FLUX, then the PuLID-SDXL/PhotoMaker batch fill, keeping
   partial results and reporting honestly.
5. Concept mode: `services/freeImageService.ts` queues Pollinations
   requests one at a time, respecting the ~45s anonymous limit with
   visible countdowns and automatic retries.
6. Frames can be previewed, downloaded, regenerated, or composed into
   a contact-sheet PNG (`lib/contactSheet.ts`).

## Architecture

```
App.tsx                    state, mode flow, generation wiring
components/                upload, selectors, grid, modal, panels
constants.ts               scene + outfit catalogue (content, not code)
lib/prompt.ts              prompt construction + pose picking (pure, tested)
lib/identity.ts            identity-provider payloads, SSE + output parsing (pure, tested)
lib/pollinations.ts        concept URL builder, retry parsing, queue (pure, tested)
lib/demo.ts                PREVIEW placeholder cards (pure, tested)
lib/contactSheet.ts        contact-sheet layout + canvas composition
lib/filenames.ts           download filename sanitisation (pure, tested)
lib/favourites.ts          favourite combos + storage parsing (pure, tested)
lib/brief.ts               concept-brief Markdown builder (pure, tested)
services/identityService.ts  DreamO/Qwen/PuLID Gradio queue client + chain
services/freeImageService.ts Pollinations concept generator client
tests/                     Vitest unit tests for everything in lib/
```

## Privacy

- **Face-matched mode:** your photo is uploaded to a free Hugging Face
  Space (DreamO by ByteDance, Qwen-Image-Edit-2511-Fast by linoyts,
  PuLID-FLUX / PuLID by yanze, or PhotoMaker V2 by TencentARC — fallback
  may use more than one) only to generate your frames, after you tick
  the permission box naming them. This app stores nothing; the Spaces
  process the image on Hugging Face infrastructure. Only upload photos
  of people who consented.
- **Concept / preview modes:** your photo never leaves your browser.
  Concept prompts (scene/outfit/pose text, no photo) go to Pollinations.
- Favourites are stored in your browser's localStorage only.
- Generated images are concepts, not photographs of real events.

## Project status

Early-stage and actively maintained. v0.7.0 upgrades the prompt system for realism; v0.6.0 upgraded the face engine
to DreamO (FLUX) with Qwen/PuLID fallbacks for realistic skin and
stronger face matching — still 100% free, no keys/payment. See
`CHANGELOG.md` and [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Contributing

Contributions welcome — scene/outfit packs, prompt improvements, UI
fixes, docs. Read `CONTRIBUTING.md` first; good first issues are labelled.

## Security

Please do not open public issues for security problems. See `SECURITY.md`.

## License

MIT — see `LICENSE`. Generated frames are produced by third-party free
services (Hugging Face Spaces / Pollinations) under their own terms.
