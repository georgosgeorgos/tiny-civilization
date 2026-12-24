# Tiny Civilization

[![Check](https://github.com/georgosgeorgos/tiny-civilization/actions/workflows/check.yml/badge.svg)](https://github.com/georgosgeorgos/tiny-civilization/actions/workflows/check.yml)

![Illustration of hex-tile islands with a frontier camp, a farming village, and a city linked by trading boats, and a ring-shaped habitat orbiting in the sky above](docs/hero.jpg)

A civilization simulation you observe rather than command. Choose how a society
begins (a frontier camp, a farmers' village, an established city, or a
deep-space habitat), then watch its people build, raise children, trade, migrate,
learn, and respond to changing land and weather. You never place a building
yourself: you write proposals to the council and decide how far to skip ahead.

## Quick start

Requires Node.js 22.6 or newer and a browser with WebGL 2 support.

```bash
npm install
npm run dev
```

Open the URL printed by Vite, usually <http://localhost:5173>. A world starts
right away; **New world** begins a different one.

The world's seed is kept in the URL, so the same link reopens the same starting
world. For example, `?seed=91&origin=farmers&speed=0` opens a paused farmers'
village. A seed reproduces the initial conditions, not a world's later history
or your interventions.

## How to play

1. **Choose a beginning.** **New world** offers four curated presets
   (*Temperate Archipelago*, *Volcanic Frontier*, *Frozen Fjord*, and *Lush
   Atoll*), four origins, four geographies (continental, archipelago, shattered,
   or wild frontier), a custom world seed, and a first aim: prosper, endure a
   winter, or connect distant settlements. **Copy Seed** (`C`) or **Share**
   copies a deterministic `?seed=...` / `#seed=...` link to bookmark and replay
   the exact starting world.
2. **Watch & inspect.** The council acts on its own. Drag to orbit, scroll to
   zoom, use `WASD` or arrow keys to pan, and click any tile to travel and open
   the **Tile Inspector**. The **Local**, **World**, **Universe**, and
   **Subatomic** views (`1`–`4`) change the scale, and the **Lens** menu follows
   the settlement, its working lands, a citizen, a neighbor society, or the
   regional network.
3. **Explore Trends, Society, Eras & What-If Lab.** Press `T` (or click
   **Trends**) to open the observer drawer (with one-click **Copy Seed** and
   **Export .md** actions in the header):
   - **Trends:** Generations bar and multi-series SVG sparklines with causal
     turning-point markers (hover dots for major dilemmas, wildfires, eras, and
     crises).
   - **Society:** Era, climate regime, moon phase, celestial spectacles,
     **Notable Dynasties** (multi-generational houses with inherited ethos
     badges—click any living notable to smoothly focus the 3D camera onto their
     **Dynasty Beacon**), **Rival Council Blocs** (*Commons*, *Guild*, and
     *Stewards* influence bars with aligned dynasties that also back Dilemma
     options), political legitimacy summary, sticky institutions & factions,
     innovations, practices, and clickable neighboring societies.
   - **Eras & What-If Lab:** Tracks your evolving **3D Era Monument** (*Hearth
     Circle* → *Starlight Tether*) ringed by permanent **Dilemma Relics**, the
     **Stratigraphic Archive** (buried era layers, ancestor relics, and legends
     referencing past dynasties), plus an interactive **History Scrubber** and
     **What-If Fork** (*Preview +25 yr* causal diff pills or **Play Fork** into
     a live alternate branch).
   - **Chronicle:** Filterable historical event log and **Export .md** /
     **Download Saga** Markdown booklet export (eras, ecological verdict,
     surviving dynasties, dilemmas & relics, and annals).
4. **Propose a change & resolve dilemmas.** Click a quick priority chip or write
   priorities such as `secure food, then favor trade`. Periodic **Council
   Dilemma** cards let you enact a decree or let the AI council auto-resolve
   when the countdown ends.
5. **Skip ahead, save, or snap a postcard.** **+1 yr**, **+100 yr**, **+1000 yr**,
   and **Run … years** simulate every person, building, and neighboring society
   in quarter-day steps. **Save** and **Load** preserve or resume a complete
   world state (map, residents, societies, chronicle, and engine checkpoint),
   while **Postcard** (`P`) exports a framed PNG snapshot of your island.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `WASD` / Arrows | Pan the observer camera |
| `Space` | Pause / resume simulation |
| `[` / `]` | Step simulation speed slower / faster |
| `T` | Toggle Trends, Society, Eras & Chronicle drawer |
| `E` | Export World Chronicle as Markdown (`.md`) |
| `C` | Copy deterministic `?seed=` share link |
| `P` | Export a framed PNG Postcard snapshot |
| `M` | Toggle procedural ocean & weather soundscape |
| `H` | Toggle cinematic (HUD-free) mode |
| `G` | Toggle gentle Cinematic Auto-Tour camera |
| `L` | Cycle 3D Spatial Ecology Lens (Natural / Soil / Drought / Contagion) |
| `R` | Recenter observer on the home settlement |
| `1`–`4` | Switch between Local, World, Universe, and Subatomic views |
| `?` | Toggle Keyboard Shortcuts & Observer Guide overlay |
| `Esc` | Dismiss Tile Inspector, drawer, or shortcuts overlay |

Writing a jump such as `advance 1 million years` runs a statistical projection
instead, with the settlement's inputs held fixed. Unlike the year controls, it
does not simulate each person and building.

![The app after a 100-year run: an island settlement with fields and roads, surrounded by the observer log, resource bar, council proposal box, and time controls](docs/screenshot.jpg)

## What the model simulates

People and settlements on screen are coupled to the research engine in
`src/simulation/`.

- **People have actual ages.** Children depend on the settlement until age 16,
  working adults staff workplaces, and elders retire at 65. Births require
  reproductive adults, food, and housing. New houses add room, not free adults.
- **Labor follows local need.** Available workers on each island are assigned to
  actual workplaces. Food shortages shift workers toward food production, and
  empty buildings produce nothing.
- **Councils build for their population and resources.** Housing makes room for
  growth, while food production and specialist work compete for limited labor.
- **Scarcity costs lives.** Food shortages cause losses in proportion to
  population and elapsed time. Aging, migration, neighboring societies, and
  settlement collapse change who lives in the world. Collapsed neighbors are not
  automatically refounded.
- **The land keeps a record.** Watershed moisture, microclimate, thermal crop
  stress, spatial disease contagion, and endogenous drought wildfires shape
  soil and canopy. Severely degraded land experiences Allee recovery slowdown,
  while fallow stewardship lets soil and forests rebound.
- **Societies keep evolving.** Sticky institutions persist while legitimacy
  holds, factions emerge under inequality, neighboring cultures diverge under
  crisis or selectively adopt practices from higher-legitimacy trade partners,
  and war outcomes carry concrete tribute or reparations stakes.

This is a simplified exploratory model, not a calibrated historical prediction.
Founding populations, household formation, and disease waves are abstracted
rather than modeled in demographic or epidemiological detail.

## Optional AI council interpreter

Local rules only recognize keywords. For freer proposals, expand **AI council
interpreter** below the proposal box and paste your own
[OpenRouter API key](https://openrouter.ai/keys). Proposals are then sent with
a small settlement summary (year, people, housing, stores, and mood) directly
from your browser to OpenRouter, and the reply is mapped onto the same council
priorities.

- The default model is [DeepSeek V4.1 Flash](https://openrouter.ai/deepseek/deepseek-v4.1-flash)
  (`deepseek/deepseek-v4.1-flash`); change the model ID in the panel to use another.
- The key is not saved to browser storage or exported files. Clear the field to
  stop using it.
- If a request fails or times out, the app falls back to local rules.
- OpenRouter usage may incur charges.

## Exporting a chronicle

**Export chronicle** downloads the research records and settlement-engine
checkpoints, which preserve the engine's random state, cellular ecology, and
fractional time. It is a record of the run, not a complete save of the visible
world. Exports carry the model version `research-foundation-3`; its ecological
and demographic rules differ from older runs.

## Project structure

| Path | Responsibility |
| --- | --- |
| `src/main.ts` | Browser entry point |
| `src/civilization-app.ts` and `src/civilization.html` | App setup, presets, and interface |
| `src/game.ts` | Visible 3D world, people, councils, settlements, and browser lifecycle |
| `src/observer-panel.ts` and `src/timeline-lab.ts` | Trends sparklines with turning-point markers, Society/Dynasties, History Scrubber & What-If Lab, Chronicle, and Tile Inspector |
| `src/era-monuments.ts` and `src/celebration.ts` | Evolving 3D era landmarks, Dilemma Relics, Dynasty Beacons, and celebratory sky-lanterns |
| `src/dilemmas.ts`, `src/notables.ts`, `src/celestial.ts` | Historical dilemmas, notable dynasties & ethos, lunar phases, aurora, and comets/eclipses |
| `src/world-save.ts`, `src/presets.ts`, `src/saga-export.ts`, `src/postcard.ts` | Complete world save/load, curated presets/`?seed=` links, Markdown Chronicle export, and PNG postcards |
| `src/ambience.ts`, `src/quality.ts`, `src/ecology-lens.ts` | Opt-in Web Audio soundscape, High/Balanced/Eco graphics presets, and 3D Spatial Ecology Lenses |
| `src/population.ts` and `src/catastrophes.ts` | Births, aging mortality, hardship losses, and natural catastrophes |
| `src/directive.ts` and `src/openrouter.ts` | Local proposal rules and the optional AI council interpreter |
| `src/simulation/` | Headless settlement ecology, culture, institutions, labor, and research engine |
| `docs/research/` | Design proposals, technical specs, and review notes |

The [research document index](docs/research/README.md) separates proposals from
current behavior; use this README and the code for the running model.

## Development

```bash
npm test         # engine, civilization, and reliability tests
npm run build    # TypeScript checks and production bundle
npm run check     # complete test and build gate used by CI
npm run dashboard # generate a 200-year multi-preset HTML observatory dashboard (reports/dashboard.html)
npm run research  # settlement-model branches, ensembles, and coupling ablations
npm run preview  # serve the production build locally
```

The production build is written to `dist/`. CI runs `npm ci` followed by
`npm run check` on pushes and pull requests. Supplementary balance scenarios run
with `node --experimental-strip-types src/simulation/balance-test.ts`; they are
diagnostics, not evidence of historical calibration.
