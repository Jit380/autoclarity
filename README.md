# AutoClarity
Review a fictional repair estimate before discussing it with a mechanic. The dashboard shows the whole case; the guided consultation presents four stages. Both use the same source catalog, currency parser, validation and browser storage.

[Homepage](https://jit380.github.io/autoclarity/) · [Dashboard](https://jit380.github.io/autoclarity/dashboard.html) · [Guided review](https://jit380.github.io/autoclarity/guided.html) · [Research and Build evidence](https://jit380.github.io/autoclarity-research/build.html) · [Research repository](https://github.com/Jit380/autoclarity-research)

## Run locally
Use Python 3: `python3 -m http.server 8214 --bind 127.0.0.1`. Open http://127.0.0.1:8214/. The app needs no installation or build step. For tests use Node 24, run `npm ci`, `npm test`, `npx playwright install chromium` and, while the server is running, `npm run browser`. CHROME_PATH can select a local Chromium executable. BASE_URL can target the deployed app. SCREEN_DIR saves actual screenshots.

## Structure
HTML provides entry points. assets contains original vector artwork and shared CSS. data contains source-reviewed educational content. js/domain.js implements monetary and saved-record rules. js/app.js connects those rules to both presentations and the saved summary. GitHub Actions tests PRs, then tests and publishes public files from main. See SPEC.md and LEARNING.md for behavior and presentation notes.

## Explore without an itemized quote

Both layouts offer an education mode that leaves the existing itemized estimate workflow intact. Select a repair, choose a service clue or use the [car parts map](https://jit380.github.io/autoclarity/explore.html). Education mode explains cost components and helps prepare questions. Complete, reconciled estimates can still be saved and reopened. [Review 4 rationale and checks](https://jit380.github.io/autoclarity-research/improve.html)

## Vehicle explorer

The [live explorer](https://jit380.github.io/autoclarity/explore.html) combines two original vehicle schematics with ten system profiles and six symptom entry points. `data/systems.json` controls the system descriptions and hotspot positions. `data/repairs.json` holds the shared repair catalog and dated source information for selected cost ranges. The homepage vehicle photograph is an original AI-generated illustration. See the [research decision record](https://jit380.github.io/autoclarity-research/improve.html#product-redesign).
