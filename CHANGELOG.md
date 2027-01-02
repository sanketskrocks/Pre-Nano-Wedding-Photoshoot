# Changelog

All notable changes to this project are documented here. This project follows
semantic versioning.

## [Unreleased]

### Fixed

- Instant-preview placeholder card no longer says "1 of 4" in the
  one-frame-at-a-time flow; the set size is only shown for multi-card
  preview sets.

## [0.9.8] - 2026-12-31

### Changed

- **One quality frame at a time, Qwen-Image-Edit-2511-Fast alone.**
  Maintainer tested v0.9.7 live: FireRed quality worst, faces not
  matching — rejected. New direction: quality generator, exact
  replica aim, generate ONE frame at a time. Qwen-2511-Fast (best
  both-face quality in the engine study) charges ~60s GPU/frame
  against the ~120s/day anonymous ZeroGPU allowance, so one frame
  fits about twice a day per visitor; the old 4-frame set (240s)
  could never fit (0 frames live 2026-12-29/30). Generate makes one
  frame; "Another frame" regenerates with the next shot-plan
  pose/framing, earlier frames kept in the history strip. Couple
  selector + precise keep-unchanged/change-only prompt kept; photo
  portrait-normalised 768x1152 and uploaded via Gradio /upload to
  the linoyts Space /infer endpoint. Honest copy everywhere: about
  2 free frames/day, exact replica best-effort, never guaranteed.
  Concept/preview also one frame at a time. Live judged frame still
  required before any public post.

## [0.9.7] - 2026-12-30

### Changed

- **One engine: FireRed-Image-Edit-1.0-Fast alone** for face-matched
  mode, replacing Qwen-Image-Edit-2511-Fast. Why: Qwen-only live
  tests returned 0 frames on anonymous ZeroGPU quota on both
  2026-12-29 and 2026-12-30 — a solution, not another problem.
  FireRed's GPU duration request is only ~10s/frame (verified
  2026-12-27), so a 4-frame set fits the ~2 GPU-min/day anonymous
  allowance. Photo sent inline as base64, portrait-normalised to
  768x1152 (output aspect follows input); safety-blocked status
  handled honestly. Couple selector (Woman + Man default) and exact
  Person 1 / Person 2 instructions kept — the 2026-12-29 gender flip
  predated the selector, so the next live retest must prove the
  selector fixes it before any public post. No engine mixing, no
  silent substitution; partials kept on quota refusal.

## [0.9.6] - 2026-12-29

### Changed

- **One engine: Qwen-Image-Edit-2511-Fast alone** for face-matched
  mode (maintainer decision after live tests: mixed-engine chains —
  FireRed, FLUX.2 klein, DreamO, PuLID — made faces/gender
  inconsistent between frames of one set). Removed the other
  engines, their prompt/payload builders and the batch tail
  cleanly; couple selector and precise Qwen instructions kept.
  If Qwen's free quota refuses mid-set, finished frames are kept
  and the missing ones reported honestly for a later retry — no
  other engine or random faces are substituted. Consent/privacy
  copy now names the single Space. Live Qwen-only face test still
  pending before any public post.

## [0.9.5] - 2026-12-29

### Fixed

- **Explicit couple selector** (live test 2026-12-29: 2 of 4 frames
  rendered two women). "Who is in the photo?" — Woman + Man (default),
  Woman + Woman, Man + Man — is stated by the user before Generate and
  injected into every provider prompt as exact Person 1 / Person 2
  instructions with a never-render clause (e.g. "Person 2 is a man…
  Never render Person 2 as a woman"), replacing conditional wording.
  Applies to face-matched, concept, batch tail, PhotoMaker class word
  and single-frame regenerate; word budgets re-trimmed and tested.
- **Per-frame progress**: each frame card shows its own stage
  (queued/generating/downloading) with a determinate bar and percent;
  progress updates no longer paint every loading frame.
- **Mobile UI**: sticky header no longer covers the canvas heading on
  scroll (scroll margin), Download/Regenerate buttons no longer
  overflow/truncate at the card edge.

## [0.9.4] - 2026-12-27

### Changed

- **Precise, model-shaped prompts per engine** (maintainer direction:
  models work better with good-quality precise instructions).
  Research on current prompt practice for each engine, then a
  structured per-frame brief (shot/action/location/lighting/
  wardrobe/grade, catalogue-restrained) feeds distinct builders:
  FireRed gets an instruction edit with an explicit KEEP-UNCHANGED
  identity list (face geometry, gender, hairstyle, skin tone, age,
  marks) before a CHANGE-ONLY list; Qwen gets a direct command with
  the keep-list repeated at the end; FLUX.2 [klein] distilled gets
  short connected prose (<=130 words — distilled klein drops clauses
  past ~100); DreamO/PuLID-FLUX get descriptive identity-first prose
  with partner differentiation. Every variant states what must never
  change, exact scene/wardrobe/camera/light specifics, unretouched
  skin finish and an avoid list; word budgets are unit-tested across
  every scene/outfit/frame. No generation quota burned; live A/B
  still pending.

## [0.9.3] - 2026-12-27

### Added

- **Better free engines first: FireRed-Image-Edit-1.0-Fast, then
  FLUX.2 [klein] 9B.** Research after the DreamO live test was judged
  not top-notch (feminised bob, waxy skin) found stronger free
  models on the same anonymous ZeroGPU quota. FireRed (whole-photo
  edit, both faces best-effort, only a 10s GPU duration request —
  the best quota fit found) now runs first, sending the photo inline
  as base64 portrait-normalised to 768×1152; FLUX.2 [klein] 9B
  (official Black Forest Labs Space, distilled 4 steps, strongest
  skin realism in class tests) second. DreamO → Qwen-Image-Edit →
  PuLID-FLUX → PuLID-SDXL/PhotoMaker remain as fallbacks; partial
  frames are kept and a quota refusal hands remaining frames to the
  next service, as before. Consent/privacy copy names the new Spaces;
  both-faces wording stays best-effort, never guaranteed. Schemas
  verified against each Space's `/gradio_api/info` (and FireRed's
  source for its base64 in/out + safety-blocked status); live A/B on
  a fresh visitor quota is still pending — no generation was burned
  during integration.

## [0.9.2] - 2026-12-27

### Fixed

- **Identity/realism prompts** after a live Haldi test (frame 2
  feminised the man with a bob/fringe, identity bleed, waxy skin):
  main person's gender presentation, hairstyle, hair length and
  hairline are now explicitly locked (never feminised/masculinised,
  no bob/fringe unless in the reference), the partner is a clearly
  different person with a different hairstyle, negatives forbid
  gender swap and fringe transfer, and skin direction is matte
  unretouched with pores/fine lines/blemishes, no airbrushing.
- **Captions match the prompt sent**: frame titles are now derived
  from the shot plan + staged action actually sent (the turmeric-
  smear pose previously captioned a close-up while the prompt staged
  dabbing; that pose now stages smears + foreheads touching).
- UI: FRAME badge no longer overlaps quota/error text; contact-sheet
  toast reports "3 of 4 frames" on partial sets instead of claiming
  all frames; Regenerate/Download buttons no longer clip on mobile;
  scene sample previews no longer show a blank white oval overlay;
  disabled Generate now looks disabled; reference preview shows the
  whole photo without cropping faces at the top.

## [0.9.1] - 2026-12-26

### Changed

- **Scene preset thumbnails replaced with realistic references.** The
  first sample previews (free-service generations) looked artificial,
  so all 24 were regenerated as photorealistic contact sheets with
  Muse's image generation at the maintainer's direction, cropped to
  480×360 JPEGs and re-embedded as the same per-scene lazy data-URI
  modules. Same "Sample preview" labelling — indicative only, never
  user results. Provenance in `docs/SCENE-REFERENCES.md`.

## [0.9.0] - 2026-12-26

### Added

- **Scene preset reference images.** Every one of the 24 scene preset
  cards now shows a real AI-generated sample thumbnail of that scene
  (Indian couple, scene-accurate light/location/wardrobe) so users can
  see the result they are choosing before generating, with a larger
  preview in the selected scene's detail box. Thumbnails are clearly
  labelled "Sample preview" — indicative only, never user results;
  your frames are generated from your photo. Images are embedded as
  per-scene base64 data-URI modules (`lib/sceneImages/`, 480×360
  JPEG, one lazily-imported chunk per preset card so the initial
  bundle stays light) — embedded as text because the release
  pipeline pushes UTF-8 snapshots only and cannot push binary
  assets — with the previous CSS gradient as fallback while loading,
  if an image fails, or offline. Prompts and seeds are recorded in
  `docs/SCENE-REFERENCES.md` for transparency and reproducibility.

## [0.8.0] - 2026-12-26

### Changed

- **Complete studio redesign.** The light pink card-and-dropdown UI is
  replaced with a dark, canvas-first studio modelled on modern AI
  generation tools (Higgsfield/Krea/Midjourney patterns): near-black
  chrome with hairline borders and one restrained champagne accent so
  the frames carry the colour, slim top bar with honest free/no-key
  status, left control rail (engine segmented control, reference-photo
  card, visual scene preset cards with CSS art per category, outfit
  chips with colour swatches, favourites chips, consent card) and a
  sticky composer bar summarising the setup above the Generate button.
- Gallery-first canvas: editorial headline, four-frame grid with hover
  actions (download/regenerate), frame index badges and captions,
  shimmer skeleton states with live queue text while generating,
  honest error cards with retry, blurred lightbox, dark prompt sheet,
  bottom toasts, and a session history strip of earlier frames.
- Empty state shows the four shot-plan ghost frames (85/50/35/70mm)
  and a 3-step explainer instead of a blank panel. Haldi preset +
  outfit are pre-selected so the studio opens ready.
- Mobile-first: canvas first, horizontally scrolling preset rail,
  sticky bottom composer with safe-area padding. Accessibility kept:
  focus rings, aria labels/pressed/checked, live regions, reduced
  motion support, contrast-checked muted text.
- No CSS framework and no new dependencies: hand-written design
  system in `index.css` (Tailwind CDN removed, so the studio renders
  identically offline), Fraunces italic display accents + Inter.
  All modes, consent, quota honesty, downloads, prompt viewer,
  favourites and retry behaviour preserved.

## [0.7.0] - 2026-12-26

### Changed

- **Photographer-grade prompt system for maximum realism.** The v0.6.0
  DreamO frames were photographic but still smooth-skinned,
  oversaturated, stiffly posed, identically framed, and missing their
  captioned action. Every frame prompt now carries: a shot plan that
  varies across the set (85mm close portrait, 50mm medium action,
  35mm wide environmental, 70mm intimate off-centre), physical action
  staging (turmeric smear on a cheek, petals frozen mid-air), one
  simple safe hand action, lighting direction derived from the scene,
  fabric/jewellery realism, unretouched skin (visible pores, natural
  shine, candid mid-moment expressions instead of stiff grins) and a
  restrained true-to-life colour grade.
- Catalogue copy is sanitised before sending: "deeply saturated",
  "soft focus", "glowing skin" and similar mood-speak no longer reach
  the model. Haldi/Mehndi/Sangeet scene and outfit copy enriched with
  softer palette and real fabric detail.
- The AI-generated partner is now explicitly a different person with
  a different hairstyle, so identity models stop cloning the main
  face's hair onto them.
- Per-provider prompt variants: DreamO and PuLID-FLUX get tuned
  identity wording, Qwen gets instruction-style edit wording (keep
  both faces, change scene/wardrobe/pose), SDXL/PhotoMaker batch get
  a compact keyword prompt, Pollinations concept gets a generic-couple
  variant with no identity claim. Negative prompts expanded
  (oversaturated, HDR glow, identical twins, same hairstyle, stiff
  posed smile, studio backdrop, fused fingers).
- Prompt viewer/copy still shows the exact frame prompt the primary
  engine receives.

## [0.6.0] - 2026-12-26

### Changed

- **New face engine for realistic skin and stronger matching.** The
  PuLID-SDXL output was rejected as waxy/dated, so face-matched mode now
  runs a quota-aware chain of free Hugging Face Spaces, one frame per
  call with varied seed/pose: **DreamO** (ByteDance, FLUX identity
  model) first, then **Qwen-Image-Edit-2511-Fast** (edits the photo
  itself, can keep both couple faces best-effort), then **PuLID-FLUX**,
  with PuLID-SDXL / PhotoMaker V2 kept only as last-resort batch fill.
- Prompts now force front-facing faces (three-quarter at most, never
  profile) plus a photorealism block and anti-waxy negative prompt.
- Honest quota handling: anonymous ZeroGPU allowance is about
  2 GPU-minutes/day per visitor (resets ~24h). A refusal mid-set moves
  the remaining frames to the next service; finished frames are kept
  and shown, missing frames say why. Random/concept faces are never
  substituted silently.
- Consent and privacy copy now names every Space the photo may be
  uploaded to (DreamO, Qwen-Image-Edit-2511-Fast, PuLID-FLUX, PuLID,
  PhotoMaker V2).

## [0.5.0] - 2026-12-26

### Changed

- **100% free, no key/signup/payment.** Removed the Gemini API-key flow
  entirely (key panel, env key, `@google/genai` dependency).
- **Face-matched generation is now the default**: upload one clear
  photo and the main face is matched exactly by a free identity model —
  PuLID (Hugging Face Space) first, PhotoMaker V2 as fallback, called
  anonymously from the browser. One call returns all 4 variations.
  Honest limits, stated in the UI: one identity is preserved (largest/
  clearest face; the partner is AI-generated), and anonymous ZeroGPU
  quota is a small shared daily pool, so runs can occasionally be
  refused — the app tries the second service, then says so plainly.
  Photo upload happens only in this mode, only after a consent tick.
- **Concept-only mode**: free Pollinations text-to-image (432×768,
  small watermark, ~1 image/45s) with sequential queue, countdowns and
  automatic rate-limit retries. Clearly labelled everywhere: faces are
  generic AI people, NOT matched to your photo. Photo never uploaded.
- Demo mode renamed **Instant preview** (placeholder cards, `?demo=1`
  still works). Per-frame retry, cancel generation, live progress.

## [0.4.0] - 2026-12-26

### Added

- Bring-your-own-key UI: paste your own free Gemini API key into the app
  (including on the live GitHub Pages demo) to generate real frames.
  The key is kept in sessionStorage for the browser tab session only —
  never localStorage, never in the build or repo, never logged — and is
  sent nowhere except Google's Gemini API. Show/Hide, masked status
  ("Key active (session only) ••••last4"), Clear key, and a link to get
  a free key. Saving a key switches Demo mode off; clearing it returns
  to Demo mode (unless an environment key is configured, which a pasted
  key overrides for the session).

## [0.3.1] - 2026-12-26

### Fixed

- Contact-sheet download no longer blanks the page: removed the lucide
  CDN script whose `createIcons()` replaced React-owned elements behind
  React's back (crashing React when the download button swapped to a
  spinner); icons are now inline React SVGs. Downloads also revoke
  object URLs after a delay instead of immediately.
- Mobile layout: per-frame Download/Regenerate buttons stack/wrap
  instead of overlapping and truncating, and pose headings wrap cleanly
  instead of being clipped by the cards.
- Contact-sheet captions are no longer horizontally squished: titles
  wrap onto up to two lines at a readable size (ellipsis if still too
  long) instead of being scaled to fit one line.

## [0.3.0] - 2026-12-26

### Added

- Live demo on GitHub Pages (Demo mode, bring-your-own-key warning):
  https://sanketskrocks.github.io/Pre-Nano-Wedding-Photoshoot/
- Indian regional scene pack: Haldi Morning, Mehndi Garden, Sangeet Night,
  Temple Editorial and Palace Editorial scenes (24 scenes total), plus
  Haldi Yellow, Mehndi Green & Pink and Sangeet Sequin Glam outfits
  (21 outfit directions total).
- Prompt transparency: view and copy the exact prompt behind each frame
  (works in Demo mode too — demo frames carry the real prompt).
- Concept brief export: download a Markdown brief with scene, outfit,
  style lock, shot list and full prompts for the photographer; demo
  briefs are labelled DEMO.
- Favourites: save scene+outfit combinations in localStorage and
  re-apply them in one tap.

### Changed

- Upgraded dependencies (Dependabot #1–#5, tested together): @google/genai 3,
  TypeScript 7, Vite 8, @vitejs/plugin-react 6, @types/node 26; added
  @types/react and @types/react-dom. Fixed the two type errors TypeScript 7
  surfaced (MessageBox props, possibly-undefined candidate content).

## [0.2.0] - 2026-12-26

### Added

- Demo mode: explore the full UI with clearly labelled placeholder concept
  cards — no API key and no photo upload needed. Deep-link with `?demo=1`.
  Without a configured key the app now starts in Demo mode instead of
  failing, and shows friendly setup guidance.
- Contact-sheet download: compose all generated frames into one labelled
  PNG for easy sharing with a partner or photographer.
- Unit tests (Vitest) for prompt construction, pose picking, contact-sheet
  layout maths, filename sanitisation and demo-card generation.
  Run with `npm test`; CI runs them on every push/PR.
- Accessibility: keyboard-operable frame preview, aria labels on all
  actions, focus-visible rings, dialog semantics with initial focus,
  live-region status messages, labelled upload control.

### Changed

- Prompt construction and pose picking extracted to `lib/prompt.ts` so the
  style/outfit lock wording is reviewable and tested in one place.
- Gemini client is created lazily; a missing key raises a clear,
  actionable error instead of an SDK failure.

## [0.1.0] - 2026-12-26

### Added

- MIT license, making the project genuinely open source.
- Professional README with setup, privacy and API-key safety guidance.
- Contributing guide, code of conduct and security policy.
- GitHub issue and pull-request templates.
- Continuous integration: install, typecheck and build on every push/PR.
- Dependabot configuration for npm and GitHub Actions updates.
- `.env.example` and hardened `.gitignore` for environment files.
- `AGENTS.md` maintainer workflow notes for AI-assisted maintenance.

### Changed

- Package metadata: description, keywords, repository and license fields.
- Added `npm run typecheck` script.

## [0.0.0] - 2025-10-12

- Initial AI pre-wedding photoshoot concept generator.
