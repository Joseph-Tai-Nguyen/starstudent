# Open-Source & Public-Domain Content

Mission Stars bundles all kid-facing learning assets locally in `public/` or typed modules so there are **no runtime third-party requests, no ads, and no tracking**.

## Coloring Studio Pages (`public/coloring/`)

All bundled coloring pages are **Public Domain (`PD`)** educational line drawings originally donated by **Pearson Scott Foresman** to Wikimedia Commons. Every file was verified visually to confirm clean, kid-appropriate line art without copyrighted characters or text labels.

| ID | Title (EN / FR) | Category | Author | License | Source |
| --- | --- | --- | --- | --- | --- |
| `friendly-cat` | Friendly Cat / Chat curieux | Animals | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Siamese_Cat_(PSF).png) |
| `african-elephant` | Elephant / Éléphant | Animals | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:African_elephant_(PSF).png) |
| `wise-owl` | Wise Owl / Hibou sage | Animals | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Owl_(PSF).png) |
| `ocean-whale` | Ocean Whale / Baleine | Animals | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Whale_(PSF).png) |
| `magic-unicorn` | Magic Unicorn / Licorne magique | Fairy Tales & Magic | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Unicorn_2_(PSF).png) |
| `storybook-castle` | Storybook Castle / Château de conte | Fairy Tales & Magic | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Castle_(PSF).png) |
| `royal-crown` | Royal Crown / Couronne royale | Fairy Tales & Magic | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Coronet_(PSF).png) |
| `storybook-dragon` | Storybook Dragon / Dragon magique | Fairy Tales & Magic | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Wyvern_(PSF).png) |
| `space-rocket` | Rocket Launch / Décollage de fusée | Vehicles & Space | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Rocket_Takes_Off_(PSF).png) |
| `steam-train` | Steam Train / Train à vapeur | Vehicles & Space | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cowcatcher_(PSF).png) |
| `ocean-sailboat` | Sailing Ship / Grand voilier | Vehicles & Space | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Bark_-_Ship_(PSF).png) |
| `triceratops-dino` | Triceratops / Tricératops | Nature & Dinos | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Triceratops_(PSF).png) |
| `garden-butterfly` | Garden Butterfly / Papillon | Nature & Dinos | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Butterfly_top_PSF.png) |
| `spring-tulip` | Spring Tulip / Tulipe | Nature & Dinos | Pearson Scott Foresman | PD | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tulip_(PSF).png) |

## Importing More Coloring Pages

Use the local Node CLI script `scripts/import-coloring-page.mjs` (never bundled into the web app). It accepts only **CC0-1.0** or **PD** files from `upload.wikimedia.org` or `openclipart.org`, checks file size (≤ 1 MB), sanitizes SVGs (stripping `<script>`, event handlers, `<foreignObject>`, and external references so HTML5 Canvas stays untainted), saves the file under `public/coloring/`, and updates `src/features/games/coloring/catalog.json`.

```bash
node scripts/import-coloring-page.mjs \
  --url "https://upload.wikimedia.org/wikipedia/commons/..." \
  --id "friendly-turtle" \
  --title-en "Friendly Turtle" \
  --title-fr "Tortue" \
  --category animals \
  --license PD \
  --author "Author Name" \
  --source-page "https://commons.wikimedia.org/wiki/File:..."
```

Always visually inspect every imported file before committing to verify the license, kid appropriateness, and clean closed outlines.

## English & French Reading Datasets (`src/features/games/literacy/datasets/`)

- **English (`english.ts`)**: Curated early-literacy vocabulary derived from public-domain **Dolch** Pre-Primer / Primer / Grade 1 sight words and classic CVC phonics families, paired with original short beginner sentences and Unicode emoji visual cues.
- **French (`french.ts`)**: Original curated beginner Canadian-French word list (everyday Canadian & French Immersion vocabulary including *autobus, érable, castor, patin, tuque, île*, common syllables, and accented letters `é, è, ê, î, ô, ù, ç, à, â`) and original short beginner sentences. No proprietary lists are copied.
- **Read-aloud audio**: Uses the device's built-in Web Speech API (`speechSynthesis`) with `en-CA`/`en-US` and `fr-CA`/`fr-FR` voices on direct user taps — zero third-party audio APIs or tracking.

## Single-Line Letter Tracing Font (`src/features/games/literacy/glyphs.generated.ts`)

Base single-line letter & numeral stroke paths (`A–Z`, `a–z`, `0–9`) are generated from the Hershey Futura Light (`futural.jhf`) vector font data using `scripts/build-hershey-glyphs.mjs` (zero GPL library code is used). French accented characters (`é, è, ê, î, ô, ù, à, â, ç, É, È, Ê, Î, Ô, Ù, À, Ç`) are composed in `src/features/games/literacy/glyph-overrides.ts`.

Required Hershey Fonts acknowledgements:
- The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U. S. National Bureau of Standards.
- The format of the Font data in this distribution was originally created by James Hurt, Cognition, Inc., 900 Technology Park Drive, Billerica, MA 01821 (mit-eddie!ci-dandelion!hurt).
