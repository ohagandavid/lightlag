# Lightlag tests

Like the rest of Lightlag, this test system was generated entirely by Claude (Anthropic's AI model) in Claude Code.

Run everything from the project folder:

    ./run-tests.sh            # syntax, logic tests, screenshot checks (~3 min)
    ./run-tests.sh --quick    # syntax and logic tests only (~10 s)
    ./run-tests.sh --soak     # adds a long randomized soak over 10 galaxies
    ./run-tests.sh --shots    # screenshots only
    ./run-tests.sh --only market,map

Exit code 0 means everything passed. Output lands in `tests/out/`:
`unit.log` (full logic test log), one PNG per scenario, and `index.html`,
a contact sheet with every screenshot (green border = passed).

Needs: Docker only, via `./docker-test.sh` (same options; see `.devcontainer/`). Or locally: `node` 18+ (Debian 13 ships 20), `firefox` and `python3` for screenshots.
No npm packages.

## What's checked

- **Syntax**: every script parses; every script `index.html` loads exists.
- **Logic** (`tests/unit/`, Node's built-in test runner): the real game files run in a
  VM with a stub DOM (`tests/harness.js`). Covers galaxy generation for several galaxy settings,
  markets, lightlag news delays, wars and peace, contracts, bounties, etiquette for each
  species, hailing, reputation, death and respawn, crew upkeep, landing tolerance,
  derelicts, save/load/export, routing, and a render of every screen at every dockable
  location that fails on visible `undefined`, `NaN` or `[object Object]`.
  `soak.test.js` flies, fights, docks and jumps at random, checking for crashes,
  NaN state and runaway entity counts.
- **Screenshots** (`tests/visual/`): `run-tests.sh` builds `tests/out/shot.html` from
  `index.html`, and `scenarios.js` drives the real game into each named state in
  headless Firefox (with a throwaway profile, so your open Firefox is untouched).
  On success the page shows a green square bottom-right; any error paints a red banner.
  `check_png.py` checks for both and for blank images, so a person only needs to look
  at the contact sheet for judgment calls (layout, looks).

Tests are reproducible: set `TEST_SEED=n` to change the in-game randomness, and
`SOAK_SEEDS=1,2,3 SOAK_JUMPS=25` to tune the soak.

## Adding tests

- Logic: add a `*.test.js` in `tests/unit/`. `load()` gives a fresh game; `g.run(code)`
  evaluates code inside it and returns plain data.
- Screenshot: add a function to the `S` table in `tests/visual/scenarios.js` and its
  name to `SCEN` in `run-tests.sh` (append `@WxH` for another window size).
