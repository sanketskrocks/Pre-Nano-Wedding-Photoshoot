# Roadmap

Pre-Nano Wedding Photoshoot is an early-stage, actively maintained
open-source tool. This roadmap is honest about what exists, what is next,
and what is only an idea.

## Now (shipped)

- [x] **Free face-matched generation**: both faces best-effort from one
      photo via FireRed-Image-Edit-1.0-Fast, one frame per call — one
      engine per set for consistent faces (v0.9.6, after mixed-engine
      chains flipped identity mid-set); no signup, key or payment;
      partial results kept on quota refusal
- [x] **Concept-only mode**: free Pollinations text-to-image, clearly
      labelled "faces not matched", sequential queue + countdown retries
- [x] **Instant preview**: labelled placeholder cards, deep-link `?demo=1`
- [x] 24 curated scenes and 21 outfit directions (`constants.ts`),
      including the Indian regional pack (Haldi, Mehndi, Sangeet,
      temple and palace editorial)
- [x] Regenerate/retry a single frame, cancel generation, live progress
- [x] Contact-sheet download, prompt transparency, concept-brief export
- [x] Favourites saved locally; full-screen keyboard-accessible preview
- [x] Live app on GitHub Pages, auto-deployed from `main`
- [x] Unit tests for prompts, provider payloads, SSE/output parsing,
      retry parsing, queue logic, layout and filenames

## Next

- [ ] Prompt editing: edit the generated prompt before running
- [ ] Component tests and an end-to-end smoke test in preview mode
- [ ] More identity providers as free Spaces appear (multi-face
      matching when a free model can truly do it)
- [ ] Hindi-first localisation

## Later

- [ ] Destination scene packs (Goa, Udaipur, Bali, Santorini) with
      local photographers
- [ ] Pose-direction editor with per-frame notes

## Not planned

- Random faces presented as face-matched. Concept frames stay labelled.
- Fake or stock "sample generations" presented as real output.
- Keys, signup walls or payment for generation. Free means free.
- Uploading user photos anywhere except the free identity Space the
  user consented to, in face-matched mode only.
