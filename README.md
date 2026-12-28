# Lightlag

A free, open-source top-down space opera trading and combat game in plain HTML5 and JavaScript.

**Play for free in your browser: https://ohagandavid.github.io/lightlag/**

**Get the source, fork or download the game on GitHub: https://github.com/ohagandavid/lightlag**

Lightlag is free to play and free to use, study, modify, and redistribute, including
for commercial purposes, under the [MIT License](LICENSE), subject to its terms.
The bundled Alegreya Sans fonts have their own [SIL Open Font License 1.1](fonts/OFL.txt).

> **Authorship:** Lightlag was generated entirely by Claude (Anthropic's AI model, Claude Opus 5.5) working in Claude Code: the game code, procedural art, sound, tests, design document, and this documentation. David O'Hagan supplied the concept and direction through prompts; no code or assets were written by hand.

Gates thread the galaxy, a couple of AU out from every gravity well, and crossing one
takes days. News travels only as fast as ordinary ships and waits at every station for
the next one out, so every system lives on weeks-old information, and a captain who
sails the hour they hear something can outrun it. Trade, haul contracts, mine, explore wild systems and rogue
planets, fight raiders, and try not to offend species whose etiquette you don't know yet.

Every galaxy is generated as you explore. **Advanced World Generation** on the title
screen picks the galaxy type (spiral, barred, elliptical, lenticular, irregular), age,
size (10 thousand to a trillion stars), how common civilisations and empires are, gate
upkeep, and lawlessness.

## Play

Play online at https://ohagandavid.github.io/lightlag/, or open `index.html` in Firefox, Chrome, or Edge on Linux or Windows. No install, no build,
no server. Progress autosaves in the browser; use **Export save** in the Esc menu to move
a career between browsers or machines.

Controls: WASD to fly (hold S to flip and burn), Q and E to strafe once you fit strafe engines, Space to fire, F to dock, J to jump, M for the 3D gate map (Tab for the whole galaxy), G for the gravitic
HUD, Z for autopilot, H to hail, C to scan, I for the captain's console, and Esc for the menu and the
full list.

## License

Lightlag's original code, assets, and documentation are made available under the
[MIT License](LICENSE), to the extent that the project holds rights in them. You may
use, copy, modify, fork, redistribute, and sell copies, provided you retain the
copyright and license notices as required by the MIT License. The game is provided
without warranty. This license does not claim copyright in material that is not
copyrightable or grant rights in third-party material.

The bundled Alegreya Sans font files are distributed separately under the
[SIL Open Font License, Version 1.1](fonts/OFL.txt), with their original copyright
notice. Third-party test dependencies retain their respective licenses.

## Project layout

| Path | Contents |
| --- | --- |
| `index.html`, `style.css` | The page |
| `js/` | Game code, a folder for each part of the game: toolbox, catalogue, galaxy creator, in-system map generator, society, flight, port, drawing, GUI. [`js/README.md`](js/README.md) is the map |
| `tests/` | Automated tests: stories in Gherkin, screens photographed in Firefox, unit tests |
| `run-tests.sh` | Runs every test; exit code 0 means all passed |
| `docker-test.sh`, `.devcontainer/` | Runs the same tests in a Docker container (nothing else to install) |
| `package.json`, `cucumber.js` | The test libraries (the game itself needs none) and the story runner's settings |
| `docs/` | Design document (OpenDocument) and the script that generates it |

## Tests

The high-level tests are stories, written like plot summaries and played against the real
game:

```gherkin
Scenario: A famine at home is not yet news six jumps away
  Given Tomas has cast off from the capital
  When a famine breaks out in his home system
  Then the home system knows of it at once
  But the system with the longest lightlag within six jumps, more than ten days away, has not heard
```

Run them, and everything else, in the dev container (`.devcontainer/`, also usable from
VS Code "Reopen in Container"), with nothing but Docker installed:

    ./docker-test.sh          # everything, and how much of the game's code the tests ran (~2 min)
    ./docker-test.sh --quick  # everything but the screenshots (~1 min)

`./run-tests.sh` takes the same options without Docker, after `npm ci`. See
`tests/README.md` for details, and for how to add a story.

## Design document

`docs/Lightlag-design.odt` opens in LibreOffice or OpenOffice. It is generated from the
game's own data tables and test screenshots, in the test container, then converted with
LibreOffice on the host:

    ./docker-test.sh && ./docker-test.sh node docs/make-design-doc.js
    soffice --headless --convert-to odt --outdir docs docs/Lightlag-design.fodt
