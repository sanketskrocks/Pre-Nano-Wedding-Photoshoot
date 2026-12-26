# Roadmap

Pre-Nano Wedding Photoshoot is an early-stage, actively maintained
open-source tool. This roadmap is honest about what exists, what is next,
and what is only an idea. Items move when real user feedback says so —
open an issue to argue for a change in priority.

## Now (shipped)

- [x] Four cohesive 9:16 concept frames from one couple reference photo,
      with scene, outfit and lighting locked across the set
- [x] 24 curated scenes and 21 outfit directions (`constants.ts`)
- [x] Regenerate a single frame without redoing the whole set
- [x] Full-screen preview (Escape to close, keyboard accessible)
- [x] **Demo mode** — explore the full UI with clearly labelled placeholder
      concept cards, no API key and no photo upload (`?demo=1` deep link)
- [x] **Contact-sheet download** — all frames composed into one labelled PNG
- [x] Friendly missing-API-key state with setup guidance instead of a
      cryptic failure
- [x] Unit tests for prompt construction, pose picking, contact-sheet
      layout, filename handling and demo cards (`npm test`)
- [x] Accessibility pass: aria labels, focus-visible states, dialog
      semantics, live-region messages
- [x] **Live demo** on GitHub Pages (Demo mode; bring-your-own-key warning)
- [x] **Indian regional scene pack**: Haldi, Mehndi, Sangeet, temple and
      palace editorial scenes + matching outfits
- [x] **Prompt transparency**: view and copy each frame's exact prompt
- [x] **Favourites**: save scene/outfit combinations locally
- [x] **Concept brief export**: Markdown brief a photographer can shoot from

## Next

- [ ] Backend proxy example so a public demo never exposes an API key
      (today the app is bring-your-own-key and local-first)
- [ ] Prompt editing: edit the generated prompt before running
      (view/copy shipped in v0.3.0)
- [ ] Component tests and an end-to-end smoke test in Demo mode

## Later

- [ ] Destination scene packs (Goa, Udaipur, Bali, Santorini) contributed
      with local photographers
- [ ] Pose-direction editor with per-frame notes
- [ ] Optional hosted demo with rate-limited, server-side generation
- [ ] Localisation of the UI (Hindi first)

## Not planned

- Fake or stock "sample generations" presented as real output. Demo cards
  stay clearly labelled.
- Uploading user photos anywhere except the model API the user configured.
- Removing the bring-your-own-key option.
