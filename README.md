# Pre-Nano Wedding Photoshoot

An open-source AI concept tool for couples and wedding photographers: upload one
reference photo of a couple, choose a scene and outfit direction, and generate
four cohesive, cinematic 9:16 pre-wedding photoshoot concepts.

Built for fast visual exploration before a real shoot — mood, location, outfit
and pose direction in minutes, instead of expensive trial shoots or generic
stock references.

## Why this exists

Pre-wedding shoots are planned from scattered references, and couples often
cannot visualise themselves in a concept until the shoot day. This project
turns one reference photo into a consistent set of concept frames with a locked
lighting/style direction, so couples and photographers can agree on a look
before booking locations, outfits and crew.

## Features

- Upload a couple reference photo
- Curated scene concepts with pose directions
- Curated outfit directions, kept consistent across the set
- Four generated variations per run, in 9:16 portrait format
- Locked colour, mood and cinematic lighting direction across variations
- Regenerate a single frame without redoing the whole set
- Full-screen preview of generated frames

## How it works

1. The user uploads a reference photo in the browser.
2. The user selects a scene and an outfit direction.
3. The app builds a structured prompt from the scene, outfit, pose and style
   lock in `constants.ts`.
4. The prompt and reference image are sent to Google's Gemini image model via
   `services/geminiService.ts`.
5. Four variations are generated in parallel and shown in a grid.

## Run locally

Prerequisites: Node.js 20+ and a Gemini API key.

```bash
npm install
cp .env.example .env.local
# Edit .env.local and set GEMINI_API_KEY
npm run dev
```

Then open the local URL printed by Vite (default: http://localhost:3000).

### Scripts

```bash
npm run dev        # start the dev server
npm run typecheck  # TypeScript check
npm run build      # production build
npm run preview    # preview the production build
```

## Privacy and API-key safety

- Bring your own Gemini API key. No key is included in this repository.
- This is a client-side app: a key used in the browser can be seen by anyone
  who can load the page. Use it locally, or with a restricted key, for
  personal experimentation.
- For a public deployment, put the model call behind your own backend proxy
  so the key never reaches the browser. This is on the roadmap.
- Only upload photos of people who have consented to this use. Generated
  images are concepts, not photographs of real events.

## Project status

Early-stage and actively maintained. The current release focuses on concept
generation quality and consistency. See `CHANGELOG.md` for releases and the
roadmap below for what is next.

## Roadmap

- [ ] Backend proxy example so public demos never expose API keys
- [ ] Downloadable contact sheet (all four frames in one image)
- [ ] More scene packs: Indian regional, destination, studio editorial
- [ ] Pose and outfit favourites, saved locally
- [ ] Prompt transparency: view/edit the generated prompt before running
- [ ] Accessibility pass and keyboard navigation
- [ ] Automated tests for prompt construction

## Contributing

Contributions are welcome — new scene/outfit packs, prompt improvements, UI
fixes and documentation. Please read `CONTRIBUTING.md` first, and open an
issue before large changes so we can agree on direction.

## Security

Please do not open public issues for security problems. See `SECURITY.md`.

## License

MIT — see `LICENSE`.
