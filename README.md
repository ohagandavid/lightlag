# Lightlag

A top-down space opera trading and combat game in plain HTML5 and JavaScript.

**Play in your browser: https://ohagandavid.github.io/lightlag/**

> **Authorship:** Lightlag was generated entirely by Claude (Anthropic's AI model, Claude Opus 5.5) working in Claude Code: the game code, procedural art, sound, tests, design document and this documentation. David O'Hagan supplied the concept and direction through prompts; no code or assets were written by hand.

Gates thread the galaxy, a couple of AU out from every gravity well, and crossing one
takes days. News travels only as fast as ordinary ships and waits at every station for
the next one out, so every system lives on weeks-old information, and a captain who
leaves at once can outrun it. Trade, haul contracts, mine, explore wild systems and rogue
planets, fight raiders, and try not to offend species whose etiquette you don't know yet.

Every galaxy is generated as you explore. **Advanced World Generation** on the title
screen picks the galaxy type (spiral, barred, elliptical, lenticular, irregular), age,
size (10 thousand to a trillion stars), how common civilisations and empires are, gate
upkeep and lawlessness.

## Play

Play online at https://ohagandavid.github.io/lightlag/, or open `index.html` in Firefox, Chrome or Edge on Linux or Windows. No install, no build,
no server. Progress autosaves in the browser; use **Export save** in the Esc menu to move
a career between browsers or machines.

Controls: WASD to fly, Space to fire, E to dock, J to jump, M for the 3D gate map (Tab for the whole galaxy), G for the gravitic
HUD, Z for autopilot, H to hail, C to scan, I for the captain's console, Esc for the menu and the
full list.

## Project layout

| Path | Contents |
| --- | --- |
| `index.html`, `style.css` | The page |
| `js/` | Game code: data, universe generation, flight and combat, rendering, UI, main loop |
| `tests/` | Automated tests: logic, UI sweep, soak, headless screenshot checks |
| `run-tests.sh` | Runs every test; exit code 0 means all passed |
| `docker-test.sh`, `.devcontainer/` | Runs the same tests in a Docker container (no local node/firefox needed) |
| `docs/` | Design document (OpenDocument) and the script that generates it |

## Tests

    ./run-tests.sh          # everything (~3 min): needs node, firefox, python3
    ./run-tests.sh --quick  # logic tests only (~10 s)

Or, with nothing but Docker installed, run the same tests in the dev container
(`.devcontainer/`, also usable from VS Code "Reopen in Container"):

    ./docker-test.sh          # same options as run-tests.sh
    ./docker-test.sh --quick

See `tests/README.md` for details.

## Design document

`docs/Lightlag-design.odt` opens in LibreOffice or OpenOffice. It is generated from the
game's own data tables and test screenshots:

    ./run-tests.sh --shots && node docs/make-design-doc.js
