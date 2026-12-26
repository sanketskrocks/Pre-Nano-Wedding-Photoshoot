# Scene preset sample references

Every scene preset card shows an AI-generated **sample preview** thumbnail
(`lib/sceneImages/<scene-id>.ts`, 480×360 JPEG embedded as a base64
data URI, one lazily-imported module/chunk per scene) so users can see the light,
location and wardrobe direction they are choosing. These are indicative
previews only — **not user results** and not a promise of an identical
frame. Your frames are generated from your photo, scene and outfit.

## Provenance (v0.9.1)

The current thumbnails were generated on 2026-12-26 with Muse's image
generation at the maintainer's direction, after the first set of
free-service thumbnails (v0.9.0, Pollinations Classic / FLUX.1-schnell)
was judged too artificial-looking. The 24 scenes were generated as four
photorealistic 3×2 contact sheets (a consistent young Indian couple,
scene-accurate light, location and wardrobe per cell), each cell was
cropped (dividers trimmed, 4:3, 480×360 JPEG quality 82) and embedded
as its scene's data-URI module. No stock photography, no hotlinking, no
real people's photos — the couple is AI-generated.

Sheet → scene mapping (cells left-to-right, top row then bottom row):

| Sheet | Scenes |
|---|---|
| 1 | `cinematicTwilightSparkles`, `pinkFlowerCandid`, `sareeKurtaModern`, `nightSparklesFlash`, `blackAndWhiteStudio`, `mistyMornLake` |
| 2 | `mountainSunset`, `goldenFieldModern`, `dawnBeachMoody`, `tuscanVineyardPastel`, `redwoodForestAdventure`, `kyotoCherry` |
| 3 | `urbanLoftMinimal`, `minimalistFilm`, `modernUrban`, `bollywoodRoyaltyPastel`, `luxurySnow`, `rainParis` |
| 4 | `artDecoBar`, `haldiMorning`, `mehndiGarden`, `sangeetNight`, `templeEditorial`, `palaceEditorialDaylight` |

Thumbnails are embedded as text modules rather than binary
`public/scenes/*.jpg` assets because the maintainer's release pipeline
pushes UTF-8 snapshots only — binary files cannot be pushed through
it. Embedding also means the previews work identically on GitHub
Pages subpaths and offline. Each scene is a separate module loaded
via dynamic import when its preset card nears the viewport, so the
initial bundle carries none of the image data; the CSS
gradient remains the loading/failure fallback. To regenerate a
thumbnail, replace the base64 payload in its module (keep it a
480×360 JPEG, ideally under ~50 KB) and update this file.
