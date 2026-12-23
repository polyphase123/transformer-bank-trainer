# Transformer Bank Trainer PH

An interactive 3D trainer for distribution transformer connections. Pick a connection, turn the pole around, and put a tester on any two wires. Plain HTML, CSS and JavaScript, with no build step. Works on phones.

Each utility has its own folder. The first is `MERALCO/`.

## MERALCO connections

| Connection | Pots | Hot to hot | Hot to neutral | Basis |
|---|---|---|---|---|
| 230 V, 1-phase, 2-wire | 1 | 230 V | not delivered | Service in MERALCO files |
| 230 V, 1-phase, 3-wire | 1 | 230 V | 115 V | Service in MERALCO files |
| 230 V wye, 4-wire | 3, or padmount | 230 V | 133 V | Service in MERALCO files |
| 400Y/230 V | 3, or padmount | 400 V | 230 V | Service in MERALCO files |
| 460Y/265 V | 3, or padmount | 460 V | 265 V | Service in MERALCO files |
| 230 V closed delta, 4-wire | 3 | 230 V | 115 V, high leg (b) 199 V | Field practice, not in the files |
| 230 V open delta, 4-wire | 2 | 230 V | 115 V, high leg 199 V | Field practice, not in the files |

**Inspect** flies to each connection and numbers the parts: line tap, fuse cutout (it opens and closes), lightning arrester, pot hardware, terminals, secondary rack, grounding and meter. **Assemble** builds the pole or padmount one step at a time.

The hardware shapes and the assembly order follow manufacturer manuals and a US utility example, listed in the app. No MERALCO pole construction drawing was found, so sizes and spacing are illustrative.

How the pots are wired inside each bank is engineering inference from the service and nameplate voltages. The app labels this on every connection.

Sources: MERALCO "Service Application Process" and "[Electrical Design Standards](https://meralcomain.s3-ap-southeast-1.amazonaws.com/documents/presentation/2017-09/meralco-power-up-forum_electrical-design-standards.pdf)" Power Up Forum decks. The source files themselves are not in this repository.

## Run it

Browsers block JavaScript modules opened straight from disk, so use a small local server:

    python3 -m http.server

Then open http://localhost:8000. To host it, serve the repository root as a static site, for example with GitHub Pages from the `main` branch.

## Test

    node --test tests/phasor.test.mjs
    node tests/trace.mjs && python3 tests/solve.py trace.json

The second line is an independent check and needs `playwright-core` and Chrome. `tests/solve.py` takes the end points of the wires drawn in 3D (`trace()` in `scene.js`), works out what is connected to what, and solves that circuit without using `phasor.js`.

## Files

- `MERALCO/js/data.js`: connections, glossary, lessons and sources. Edit this to change content.
- `MERALCO/js/phasor.js`: voltage and current maths.
- `MERALCO/js/scene.js`: 3D view. `map.js`: voltage map and waves. `app.js`: controls.
- `vendor/`: three.js 0.188.0 (MIT) and the Barlow font (OFL), stored locally so nothing loads from other sites.

For training only. Not a wiring guide. Not affiliated with or endorsed by MERALCO. Only qualified and authorized people should work on electrical lines.
