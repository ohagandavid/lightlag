# Lightlag

A top-down space opera trading and combat game in plain HTML5 and JavaScript.

**Play in your browser: https://ohagandavid.github.io/lightlag/**

> **Authorship:** The original Lightlag was generated entirely by Claude (Anthropic's AI model, Claude Opus 5.5) working in Claude Code: the game code, procedural art, sound, tests, design document, and this documentation. David O'Hagan supplied the concept and direction through prompts; no code or assets were written by hand. ChatGPT added the Astra graphics mode and the switch back to Classic.

Gates thread the galaxy, a couple of AU out from every gravity well, and crossing one
takes days. News travels only as fast as ordinary ships and waits at every station for
the next one out, so every system lives on weeks-old information, and a captain who
sails the hour they hear something can outrun it. Trade, haul contracts, mine, explore wild systems and rogue
planets, fight raiders, and try not to offend species whose etiquette you don't know yet.

Distant systems have their own background news history, reconstructed as you explore.
Regional events are generated from the galaxy seed and calendar without simulating every
star. News still reaches you only after its ordinary travel delay.
See [the background news design](docs/background-news.md).

Every galaxy is generated as you explore. **Advanced world generation** on the title
screen picks the galaxy type (spiral, barred, elliptical, lenticular, irregular), age,
size (10 thousand to a trillion stars), how common civilisations and empires are, gate
upkeep, and lawlessness.

## Play

Play online at https://ohagandavid.github.io/lightlag/, or open `index.html` in Firefox, Chrome, or Edge on Linux or Windows. No install, no build,
no server. Progress autosaves in the browser; use **Export save as text** in the [Esc] menu to move
a career between browsers or machines. Compatible older save schemas are upgraded automatically;
when replacing an older browser save, its original text is retained as a migration backup.
See [save schema compatibility](docs/save-schema.md).

Choose **Astra** for detailed graphics or **Classic** for the original look. You can switch
on the title screen, under **[Esc] → Settings → Graphics**, or by pressing [L] in flight.
Astra is the default. The browser remembers your choice separately from your career.
Both modes work offline.

Controls: [W] [A] [S] [D] to fly (hold [S] to flip and burn), [Q] and [E] to strafe once you fit strafe engines, [Space] to fire, [F] to dock, [J] to jump, [M] for the 3D gate map ([Tab] for the whole galaxy), [G] to toggle gravitic
assist, [N] to cycle destinations, [Z] to toggle autopilot, [H] to hail, [C] to scan, [I] to open the captain’s console, and [Esc] for the menu and the
full list.

## Project layout

| Path | Contents |
| --- | --- |
| `index.html`, `style.css` | The page |
| `js/` | Game code, a folder for each part of the game: toolbox, catalogue, galaxy creator, in-system map generator, society, flight, port, encyclopedia, drawing, GUI. [`js/README.md`](js/README.md) is the map |
| `tests/` | Automated tests: stories in Gherkin, screens photographed in Firefox and Chromium, unit tests |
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
