# Transformer Bank Trainer PH

An interactive 3D trainer for distribution transformer connections. Pick a connection, turn the pole around, and put a tester on any two wires. Plain HTML, CSS and JavaScript, with no build step. Works on phones.

Each utility has its own folder. The first is `MERALCO/`.

## MERALCO connections

| Connection | Pots | Hot to hot | Hot to neutral | Deck page |
|---|---|---|---|---|
| 230 V, 1-phase, 2-wire | 1 | 230 V | not delivered | 36 to 39 |
| 230 V, 1-phase, one leg grounded | 1 | 230 V | not delivered | 58 |
| 230 V, 1-phase, 3-wire | 1 | 230 V | 115 V | 36 to 39 |
| 230 V wye, 4-wire | 3, or padmount | 230 V | 133 V | 48, 50 |
| 400Y/230 V | 3, or padmount | 400 V | 230 V | **Not drawn.** Inferred from 49 and 51 |
| 460Y/265 V | 3, or padmount | 460 V | 265 V | 49, 51 |
| 230 V open delta | 2 | 230 V | 115 V, high leg c 199 V | 40, 41, 52 to 54 |
| 230 V closed delta | 3 | 230 V | 115 V, high leg c 199 V | 45, 56, 57 |
| 230 V open delta, corner grounded | 2 | 230 V | no neutral | 59 |
| 230 V closed delta, corner grounded | 3 | 230 V | no neutral | 60 |

Pages are slides of the "[Refresher Course on Distribution Transformers](https://www.scribd.com/presentation/381601755/Transformer-Connections-Refresher)". It has no date or approval on it, so check it against the current MERALCO construction standard. Which connection is offered on which line follows its page 35.

- **Wiring sheet** lists where every terminal goes, with the source page and a diagram, and prints.
- **Polarity** (additive or subtractive) follows the line voltage and pot size, and sets the bushing order.
- **Common mistakes** rebuilds the bank wrongly wired and shows the voltages it gives.
- **Inspect** flies to each connection. **Assemble** builds the pole one step at a time.

Not confirmed by a MERALCO document: the 400Y/230 V pole bank, tank straps and grounding (US utility standards), the assembly order, and hardware sizes and spacing. The app marks these. The decks also disagree on 13.8 kV: the refresher treats it as a delta line, the Service Application Process lists 13.8/7.97 kV grounded wye. The app follows the refresher.

Other sources: MERALCO "Service Application Process" and "[Electrical Design Standards](https://meralcomain.s3-ap-southeast-1.amazonaws.com/documents/presentation/2017-09/meralco-power-up-forum_electrical-design-standards.pdf)" Power Up Forum decks. The source files are not in this repository.

## Run it

Browsers block JavaScript modules opened straight from disk, so use a small local server:

    python3 -m http.server

Then open http://localhost:8000. To host it, serve the repository root as a static site, for example with GitHub Pages from the `main` branch.

## Test

    node --test tests/*.test.mjs
    node tests/trace.mjs && python3 tests/solve.py trace.json

`tests/deck.json` holds the terminal connections and voltages read from the deck, made without looking at the app. The first line compares the app's data with it. The second line is independent of the app's data and needs `playwright-core` and Chrome: it takes the end points of the wires drawn in 3D, works out what each terminal is joined to, checks that and the bushing order against the deck, then solves the circuit and compares the voltages.

## Files

- `MERALCO/js/data.js`: connections, glossary, lessons and sources. Edit this to change content.
- `MERALCO/js/wiring.js`: where every terminal goes. The 3D wires, diagram, sheet and voltages all read it.
- `MERALCO/js/phasor.js`: voltage and current maths.
- `MERALCO/js/scene.js`: 3D view. `map.js`: voltage map and waves. `app.js`: controls.
- `vendor/`: three.js 0.188.0 (MIT) and the Barlow font (OFL), stored locally so nothing loads from other sites.

Study and checking aid, not a work order. The nameplate, the current MERALCO construction standard and the approved work order come first. Not affiliated with or endorsed by MERALCO. Only qualified and authorized people should work on electrical lines.
