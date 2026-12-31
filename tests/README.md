# Lightlag tests

Claude (Anthropic's AI model) generated the original test system in Claude Code. ChatGPT added coverage for switching graphics modes.

The high-level tests are stories: short plot summaries of a captain's career, written in
Gherkin and played against the real game.

```gherkin
Scenario: A captain who leaves at once arrives ahead of the news
  Given Tomas carries plenty of food and 3 transit wards
  And he has cast off from the capital
  And he waits at the gate where a ship most outruns the news within four jumps
  When news breaks there and he jumps at once
  Then he arrives before the news does
  And the news catches up with him only once the gap has passed
```

## Running them

Run everything from the project folder, in the test container (Docker is the only thing
the host needs):

    ./docker-test.sh                  # syntax, unit tests, stories, screens photographed in Firefox, coverage (~2 min)
    ./docker-test.sh --quick          # syntax, unit tests, stories; screens staged without pictures (~1 min)
    ./docker-test.sh --soak           # adds the long haul: 10 galaxies, 60 systems each
    ./docker-test.sh --shots          # the screens only
    ./docker-test.sh --only market,map
    ./docker-test.sh --story "news"   # just the stories whose scenario name matches (a regex)
    ./docker-test.sh --accept market  # make the last run's market picture its approved baseline (all: every screen)
    ./docker-test.sh --quick --coverage  # a quick run that also measures coverage (a full run does by itself)
    ./docker-test.sh --plan --quick   # say which stages a run would have, and stop

In a terminal a run lists every check. When its output goes anywhere else (a file, a pipe,
or Claude) it is quiet: one line per stage with its totals, and the full details of anything
that failed, without the steps that passed or stack frames. `--verbose` and `--quiet` choose
either way. The full record is in `tests/out/` whichever you choose.

`./run-tests.sh` takes the same options outside the container, after `npm ci` (and
`npx playwright install firefox` for the screens). Exit code 0 means everything passed.
Output lands in `tests/out/`: `stories.html` and `screens.html` (Cucumber's reports, with
every step), `unit.log`, one PNG per screen with a `.json` verdict beside it, `diffs/` for
the screens that changed, `index.html`, a contact sheet of every screen, changed ones
first, and `coverage.txt` with `coverage.json`, how much of the game the tests ran.

## Screens check themselves

Each screen's picture is compared, with [pixelmatch](https://github.com/mapbox/pixelmatch),
with its approved baseline (`tests/screens.js`):

- **unchanged** (at most 20 pixels differ): passes; nobody needs to look at it.
- **changed**: the screen fails, saying what share of its pixels changed and where.
  `tests/out/diffs/<name>.png` shows only the changed area, the baseline beside or above
  the new picture, with the changed pixels in red. Look at that, not the whole screen.
  If the change is meant, `--accept <name>` makes the new picture the baseline.
- **new** (no baseline yet): passes, and says so. Look at the picture once, then accept it.

Baselines are kept out of the repository (each browser and font set draws its own, and a set
is about 15 MB), in `lightlag-baselines/<browser>/` beside the work tree, so every worktree
beside the main checkout shares them. `BASELINES=<dir>` moves them; `./docker-test.sh` mounts
that folder.

`./docker-test.sh` photographs the screens in Firefox and then in Chromium
(`SCREEN_BROWSER="firefox chromium"`, its default; set it to one browser for just that one).
Firefox's pictures, report and contact sheet are in `tests/out/`, Chromium's in
`tests/out/chromium/` (its diffs in `tests/out/chromium/diffs/`), and each browser has its own
baselines. `--accept` accepts the named screens in every browser the last run used. On a
machine without Playwright's Chromium, `CHROMIUM_PATH` (or `/usr/bin/chromium`, found without
it) is used instead; such a Chrome draws a little differently, so its baselines are kept apart
as `chromium-host`.

## How much of the game the tests ran

A full run ends with a coverage stage (`tests/coverage.js`). It reports the share of the game's
code that the unit tests and stories ran, folder by folder, and never fails a run:

    Coverage: 93.6% of the game's code ran (core 96, catalog 99, galaxy 97, ...); 72 functions never ran (every script: tests/out/coverage.txt)

In a terminal the line is a table instead: a row per folder with its share for all the tests,
for each stage alone (unit tests, stories, the long haul), and its functions that never ran.
`tests/out/coverage.txt` has that table and every script with its share, the functions no test
called, and the lines holding code that never ran; `coverage.json` holds the same as data.

- **The game's code** is every script `index.html` loads, counted in characters, leaving out
  comments and blank space. A function "never ran" when no test called it though the code
  around it ran.
- **The processes keep the record themselves**, so no package is involved. The unit tests
  have Node keep it (`NODE_V8_COVERAGE`); a worker of the stories keeps its own
  (`LIGHTLAG_RECORD`, `tests/record.js`) and, after any story that leaves 10 pages or more
  played since the last write, writes it out and lets it go, so that its memory stays flat
  (the compiled scripts are forgotten with it, or the new record would call whole functions
  run, and a closed page is freed one link at each collection, so the restart forces
  `limits.collections` of them, each after a tick). The shares come out exactly as if the
  whole record had been kept. A step file must therefore not keep a game across stories in a
  variable of its own: the record throws an error that names the script (at the end of the
  worker, a message and a non-zero exit code) and says to use `harness.shared(part)`. Only
  tests that run in Node count: the screens photographed in a browser do not, which is why
  every run also stages the screens in jsdom, without pictures.
- **Measuring makes the stories about a quarter slower**, so a `--quick` or `--story` run
  leaves it out. `--coverage` adds it (marked as narrowed when only some tests ran, since its
  shares then say little about the rest), and `--no-coverage` drops it from a full run.

## A full run fits on a small computer

The limits are written once, in `tests/limits.js`, and `fits-in-memory.feature` holds the
runner to them:

- **A worker may fill 700 MB** with the game: `cucumber.js` puts `--max-old-space-size=700`
  into `NODE_OPTIONS` (once), and every worker it forks gets it.
- **A program a story starts has 3 minutes.** A step starts a test run, a script, or a
  command with `start()` from `tests/programs.js`, which is `spawnSync` with that limit and
  without the worker's `LIGHTLAG_RECORD`; no file in `tests/stories` uses `child_process`
  itself. A story that plays a game of its own across stories shares it with
  `harness.shared(part)`, which the record's restart lets go.
- **A step of a screen in a browser has 3 minutes**, set by `tests/stories/screens-support`,
  which only the `screens` profile loads. Every other step has 1 minute, or the time it names.
- **The syntax stage reads every script in one go**: `node tests/syntax.js <files...>` prints
  `FAIL <file>` and the error, with its line, for each script that does not parse.

## The canvas notices slips

In jsdom the canvas draws nothing, but it notes every drawing slip: a NaN or Infinity
number (a ship drawn nowhere), a negative radius (a browser throws on those), and text
or colours reading "undefined", "NaN" and the like. A story whose game drew a slip fails,
naming the call, e.g. `arc: argument 0 is NaN`. So every story checks the drawing, not only
the screens.

Runs are reproducible: `TEST_SEED=n` changes the in-game randomness, and `SOAK_JUMPS=n`
changes how many systems each restless captain crosses in the long haul.

## The catalogue checks itself

Every ship, item, world, crew role, people, economy, and news event is a row in a table in
`js/catalog`, and one mistyped figure there would reach the game quietly. The story
`the-catalogue-adds-up.feature` reads every one of those tables on its own, with only
`js/core` loaded beside it and no page:

- every figure is a real number, none below zero, and every colour one a browser draws;
- every price, fee, and wage is a whole number of credits, and so is every price worked out
  from them (`upgPrice`, `thrustPrice`, `missilePrice`);
- sizes and classes run in order: missiles, warheads, gates, and the three classes of capital ship;
- wherever one table names a row of another (`corp: 'halvorsen'`, `gives: 'ore'`), that row
  is there, and no row is left without the rows that should go with it.

A slip fails the run with one line naming the row, such as
`HULLS.pelican.corp names "halvorsn", which is not one of the builders`. The rules run inside
the bare game as `AUDIT` (`tests/stories/page/catalogue.js`), one rule to a step of the story;
the last scenario plants fourteen slips in a copy of the catalogue, one at a time, and each must
be caught by name. A new table is read as soon as `js/catalog` declares it. A new field that
names a row of another table needs a row in the story's table and in `REFS`: the step fails
when the two lists differ.

## A model for every job

Each kind of work on Lightlag has an agent, a file in `.claude/agents/` that names its model and
its effort, and CLAUDE.md (section 4) lists the same jobs in a table for the session that hands
them out. The story `a-model-for-every-job.feature` reads those files and holds them to each
other and to its own table, without playing the game (`tests/agents.js` reads them, and
`tests/stories/steps/agents.js` has the steps):

- `.claude/agents/` (and any sub-folder of it) holds exactly the story's agents, one for each job
  in the story's table, each naming the model and the effort the story gives it, and each saying
  when to hand it work, what it is given, and what it hands back;
- CLAUDE.md lists each of the story's jobs in the same words, beside the same agent, model, and
  effort, has no agent the story's table lacks, and says in what order a task goes round, so the
  story's table, CLAUDE.md's table, and the agents' files are held to each other; the check also
  holds each row's model name to its id ("Sonnet 5.5" goes with `claude-sonnet-5-5`), the
  coordinating session's row too;
- the agents that only look (the test runner, the screen describer, and the reviewer) have a
  `tools:` line with no tool that edits or writes a file, and the screen describer has no `Bash`;
  the test runner and the reviewer keep `Bash` to run the tests and read the diff, and are told in
  their files to change nothing;
- the seven advisory specialists (game designer, playtester, economist, science reviewer,
  UX reviewer, performance engineer, and adversarial tester) have explicit read-only source
  tool lists, with Bash only for playtesting, economics, performance, and adversarial testing.
  They say to change nothing, and CLAUDE.md calls them when relevant without replacing the
  mandatory workflow;
- the shipper pushes only on David's word, never forces a push, and does not merge, in its file
  and in the shipper's bullet of CLAUDE.md;
- six planted slips, held in memory and never written to the agents' files, are each caught by
  name: a coder moved to another model, a reviewer without its effort, an agent with no row, a
  row with no agent, an agent listed twice, and a model whose name and id disagree.

So moving a job to another model or effort, or adding an agent, means changing three things
together: the agent's file, the table in CLAUDE.md, and the story's table. The run fails until
all three agree.

## Looking a library up

An agent that is not sure of a library's API looks it up with Context7, a documentation server,
rather than guess at it. `.mcp.json` names the server Context7 runs, which David signs in to once
on each machine. The story `context7.feature` reads the files that say so, without playing the
game (`tests/stories/steps/context7.js` has the steps): `.mcp.json` gives the server's address and
no key, the settings enable it, allow its tools, and hold nothing else, CLAUDE.md (section 2) says
when to look something up, what a lookup sends, how to switch it off, and how to be without it, no
agent's file changed for it, and the published game leaves it out. The story
`context7-sign-in.feature` holds the rest: it is the only server, Context7's own rule and skill are
held to their sums, and CLAUDE.md says who signs in, what the sign-in covers, and what a session
without one does. No step signs in, contacts a server, or needs a key.

## The libraries

| Library | Job |
| --- | --- |
| [Cucumber](https://github.com/cucumber/cucumber-js) (`@cucumber/cucumber`) | Runs the stories in `tests/stories/*.feature` |
| [jsdom](https://github.com/jsdom/jsdom) | A standard DOM in Node: `index.html` is parsed for real and its scripts run in order |
| [Playwright](https://playwright.dev) | Drives headless Firefox for the screens and photographs them |
| [pixelmatch](https://github.com/mapbox/pixelmatch) and [pngjs](https://github.com/pngjs/pngjs) | Compare each screen with its approved baseline |
| [acorn](https://github.com/acornjs/acorn) and `acorn-walk` | Read the game's scripts as a plan (`tests/layout.js`), to hold the folders to their order |
| `node:test` and `node:assert` | Node's own test runner, for the low-level invariants in `tests/unit/` |

Versions are pinned in `package-lock.json`, and all of them run on Node 20, the Node that
Debian 13 ships and the test container uses.

## How a story plays the game

`tests/harness.js` loads the game into jsdom. It stubs only what jsdom lacks: canvas
drawing accepts any call (noting slips), and the clock stands still until a test runs frames.
`requestAnimationFrame` queues the game's main loop, and `__frames(n)` runs it n times.
`Math.random` is seeded, so a story plays out the same way every time. Firefox gets the
same clock and seed, so a screen looks the same on every run.

`g.drawing(fn)` runs `fn` and returns each `fillText` and `fillRect` the canvas was asked for while it ran, in order,
with the font and alignment in force and the width the text was given, so a test can read where the game wrote
its words (`gui-keys-in-brackets.test.js`). Outside it the canvas notes nothing and keeps nothing. The stories' jsdom
engine has the same `drawing(fn)`, so a step reads the same notes from `this.engine.drawing(...)` (`steps/keys-in-brackets.js`). `tests/wordings.js` holds what that story's unit test and its
steps share: a script read as the game's text, the table of changed wordings, and the texts that name a key wrongly.

`load({ pixels: true })` gives the canvas a pixel buffer, which the stub leaves out: `createImageData`
hands back `{ width, height, data }` with a real `Uint8ClampedArray`, so Astra's painters run in full
and not skipped (`js/render/astra.js` skips a canvas with none). The images `putImageData` was handed
are in `g.painted`, and the calls to `createImageData`, `putImageData`, `drawImage`, `rotate`,
`translate`, and the two gradients are in `g.calls` as `[name, [arguments]]` (`gui-astra.test.js`
reads its rules from them). Everything else on the canvas is as it was, slips included.

`harness.bare(['core', 'catalog', 'galaxy'])` loads only some of the game's folders, into a bare
JavaScript context with no page at all: a part of the game that runs there stands on its own.
`harness.part('galaxy')` asks for the same thing by name: a folder and the folders it builds on.
The unit tests of the rules load the game this way (see "Adding a unit test").
The toolbox is tested that way, alone (`tests/unit/core.test.js` and `the-toolbox.feature`): a
tool added to `js/core` fails the first of those tests until it is listed and tested there.
`tests/layout.js` reads the scripts without running them: the names each declares and uses,
so a story can say that no folder reaches for a name from a folder loaded after it
(`js/README.md` has the plan).

Each scenario gets a fresh game page. Step definitions in `tests/stories/steps/` reach into
it with `this.play(fn, ...args)`. The source of `fn` runs inside the page, next to the
game's globals, and the arguments and result travel as JSON. Helpers for playing like a
person live in the page as `STORY` (`tests/stories/page/story.js`):

- `press`, `hold`, `click`, `type`: keys, buttons and text boxes.
- `frames`, `framesUntil`, `days`: time.
- `dockAt`, `lineUpFor`, `jumpTo`, `visit`: places.
- `breakNews`, `near`: things happening.
- `dice`: loads the game's dice for one action, when a story says "and the worst happens".
- `notes`, `report`: what a port or a landing party tells the captain.
- `slips`: finds "undefined", "NaN" and the like on screen.

Travel takes its real gate days in a story, as it does in play.

## Adding a story

1. Write it in a `.feature` file in `tests/stories/`. Name a captain and a galaxy
   ("Given Ilse Varga, a new captain in galaxy 21"), then say what happens, in the words a
   player would use.
2. Run it: `./docker-test.sh --story "<scenario name>"`. Cucumber prints a ready-to-fill
   snippet for every step it doesn't know yet.
3. Add the missing steps to the file in `tests/stories/steps/` that fits, or a new one.
   Steps play the game through `this.play()` and check with `node:assert`.
   A step that must start a program (a test run, a script, a command) does it with
   `start()` from `tests/programs.js`, never with `child_process`: it gives the program the
   3 minutes every program has, and keeps the worker's coverage record out of it. A step
   that must show how `run-tests.sh` copes with a `LIGHTLAG_RECORD` it was started with
   passes `through: ['LIGHTLAG_RECORD']` to `run()` in `quiet.js`, because `start()` takes that
   variable out of the environment it is given.

These words are already understood (`tests/stories/support/params.js`):

| Word | Matches |
| --- | --- |
| `{captain}` | The captain's name, full or first, or a pronoun: she, he, they |
| `{inventory}` | Lists like "5,000 credits, 40 crates of food staples and 3 transit wards" |
| `{good}` | A good, by its name in the game |
| `{hull}` | A hull, by its name in the game |
| `{species}` | A species, by its name in the game |
| `{shape}` | A galaxy's age and type, such as "ancient barred spiral" |
| `{stars}` | A number of stars, such as "a trillion" or "100 thousand" |
| `{key}` | A key, such as J, Escape or 2 |
| `{amount}` | A number, commas allowed |

A story name that is not the captain's is caught as a mistake.

## Adding a screen

Add a scenario to `tests/stories/screens.feature` with a tag that names the picture
(`@market`), set the scene, and end with `Then the screen reads cleanly`. To use another
window size, start with `Given a 420 by 860 pixel window`. The picture lands in
`tests/out/<tag>.png`. `--quick` stages every screen in jsdom without taking pictures.

## Adding a unit test

Some checks are about the code rather than a career, such as an invariant over every good
or every galaxy type. Put those in a `*.test.js` file in `tests/unit/`.

A unit test loads only the part of the game it is about. `part('galaxy')` gives the galaxy
creator and the folders it builds on (`js/README.md` has the order), in a bare JavaScript
context with no page; `g.run(code)` evaluates code there, and `g.play(fn, ...args)` runs a
function there. So a failing test points at its own part, and nothing in the GUI can cause the
failure or hide it.

```js
const { part } = require('../harness');
const g = part('port');   // the whole game but its drawing and its GUI
g.run('beginCareer(21)'); // a new career, docked at the capital
```

A career needs no page either: `PORT.castOff()` and `arrive(place)` stand in for the Undock
button and the dock key, and `PORT.buy`, `PORT.hire`, and the rest for the panels' buttons.

| Unit tests | Part | What they check |
| --- | --- | --- |
| `galaxy.test.js` | `galaxy` | The galaxy creator: the same galaxy from the same seed, and its gate network |
| `system.test.js` | `system` | The in-system map generator: suns, worlds, settlements, and gates |
| `background-news.test.js` | `society` | The background news: the same history from the same seed, how far the feed looks, lightlag, expiry, and market effects |
| `markets.test.js` | `flight` | The price of every good at a station (a career's books are opened in `js/flight`) |
| `save-schema.test.js` | `flight`, `port` | Versioned career migrations, data preservation, compatibility, malformed saves, and going back to the career in play when a load fails |
| `transit.test.js` | `flight` | A gate transit from end to end, and its summary |
| `difficulty.test.js` | `port` | What Easy, Medium, and Hard change: damage, raiders, insurance, and prices |
| `core.test.js` | `core` | The toolbox on its own: seeded dice, hashes, number wording, escaping, and the notice board |
| `refits.test.js` | `port` | Refits, repairs, and shore leave: the refusals a greyed-out button hides, and what a fitting sells back for |
| `giants.test.js` | `port` | Who may go down into a gas giant or an ice giant, and what a dive brings back |
| `small-print.test.js` | `flight` and `port` | The six rules the small print changed, each in the part that holds it |
| `galactic-species.test.js` | `catalog`, `galaxy`, `system`, and `port` | The 26 major species and where they live: the roster, a galactic species' sectors and lost homeworlds, the homeworlds, the civilisations round the start, and the captain's species (rules 1 to 14 of `galactic-species.feature`) |
| `galactic-species-traits.test.js` | `society`, `flight`, `system`, and `port` | What a people's traits do: standing held with a civilisation, the five etiquettes, rent, reefs, closed ports, the cargo tether, and the hulls each people sells and flies (rules 15 to 23) |
| `encyclopedia.test.js` | `encyclopedia` | The Encyclopedia Galactica: its 13 kinds and every entry (title, gist, links, See also), what a species, a civilisation, and a star system tell of what is not yet met or visited, the names found in free text, the box, and the trail of Back (rules 1 to 16 of `the-encyclopedia-galactica.feature`) |
| `who-lives-here.test.js` | `catalog` and `system` | The port descriptors of the 28 peoples who live at ports or build them, and who lives at a port: the entries in order of share, the full descriptor for the largest and the opening sentence for the rest, the heading and the count in words, the builders, a port with no count, and shares that sum to 1 and read as whole percentages that sum to 100 (rules 1 to 11 of `who-lives-here.feature`) |
| `right-word.test.js` | `system`, `society`, `flight`, `port`, and `encyclopedia` | The right word (`the-right-word.feature`, each test titled with its rule): the capitals in the names the galaxy makes and the governments named for a people (rules 3 and 9), a count of 1 and a crate of 1 good (rules 6 and 7), a people before a noun and in a notice, a word of advice, and a rumour (rules 8 and 10), the stargazers' sentences and an organisation's first line (rules 11 and 12), the words for 1 passenger and for several (rule 13), an ice-hold's government named with a small "of", and a people with no civilisation named by its adjective in the cheat codes (the review's mends of rules 3 and 8); rules 1, 2, and 5 are in `core.test.js` and rule 4 in `who-lives-here.test.js` |
| `quarters.test.js` | `system` and `port` | Quarters for everyone: each people's quarters at a port and its builders' halls, a port with no count, a concourse, the Interior row's lines (rules 1 to 5 of `quarters-for-everyone.feature`), and who goes aboard, through which quarters, with what prices and notes, or on a tether or by drone (rules 6 to 11) |
| `scans-and-crawls.test.js` | `flight` | Studying an anomaly with a scan (its data, its lab bonus, its four effects), and where the autopilot heads after a crawl into a system |
| `raiders-close-to-home.test.js` | `port` | A bounty signed in port: its pack put out at once in the port's own system, the note, and the pack kept when the captain wakes at a station after losing her ship (rules 2, 3, and 8 of `raiders-close-to-home.feature`; rules 1 and 4 to 7 are in `rules-contracts.test.js`) |
| `rules-*.test.js` | `flight` or `society` (the cook's ninth rule: `port`) | One test for each rule of combat, missiles and flak, mutiny, the hyperdrive, contracts, a pilot's helm, a cook or a deckhand in the galley, and the captain's papers (see below) |
| `room-at-the-gate.test.js` | `flight` | Room at the gate (`room-at-the-gate.feature`, each test titled with its rule): close quarters, a friend and an enemy, what a ship does when she is too near it (lets it pass, asks first, gives 10 seconds, or takes offence at once), what answers it, what it says, and the etiquette that does not change (rules 1 to 5, 7 to 14, and 16 to 22); `tests/gate-kit.js` sets the scenes (and `tests/gate-scene.js` the steps' scenes) |
| `room-at-the-gate-berth.test.js` | `port` | Room at the gate, the rules that need a berth: the one line an organisation says in a stay, what a berth, a landing, or a wreck answers, and the seconds a tunnel and a berth do not count (rules 6, 15, and 23) |
| `manners.test.js` | `flight` | What a ship's people expect of the captain: `mannersOf` (none for no custom or an enemy, each kind's numbers from the trait, settled after a hail) and the ship `hailee` picks Staged in open space and past her first 10 seconds in the system, where a ship that is no friend takes offence, since close quarters make a ship ask or let it pass (`room-at-the-gate.feature`); `tests/gate-kit.js` is the `GATE` kit that the room-at-the-gate tests set their scenes with. |
| `mind-your-distance.test.js` | `flight` (the cheat code's rule: `port`) | The Tactician's etiquette zones, one test for each of the 24 rules of `mind-your-distance.feature` that live in the game and not on the screen (rules 1 to 5, 8 to 14, 16 to 24, each titled with its rule): which ships are marked and by what ring, the words on the ring and on her line, when a zone turns red, the warning time, asking and passing ships (staged with `tests/gate-kit.js`, by the real rule), the custom the Tactician teaches, the autopilot's slowing for the Vashti in time (rule 24, both helms, a fast ship, and a stopping place near one), the cheat code `spawn calm SPECIES`, and where a ring stands against the rule of offence |
| `warship.test.js` | `port` | The "warship" cheat code, one test for each of the 11 rules of `a-warship-on-demand.feature`: the hull; its systems and bays; its hardpoints; its magazine; its hangar, wards, and HUD; the crew; the berths; the purse and the hold; the repair; entering it again; and its reply |
| `warship-restocked.test.js` | `port` | The "warship" cheat code on the hull she already flies, one test for each of the 9 rules of `a-warship-restocked.feature`: a restock against a new ship, the pods, quarters, and cryobeds kept, the weapons, modules, people, HUDs, and gates kept, the hardpoints and bays filled, the magazine, the crew and the food, the repair, and the reply; and a restock entered twice |
| `who-you-are.test.js` | `port` | When a career posts the captain's papers (rule 5 of `who-you-are.feature`) |
| `plan-bound.test.js` | `society` | Plan from the dock: the 1 system a contract is bound for (rule 3 of `plan-from-the-dock.feature`) |
| `plan-routes.test.js` | `flight` | Plan from the dock, Part 2: a route of stops (their order and the fastest chain of gates, replacing, passing through, refusals, clearing), the day of arrival and the days to spare or late, an older save, and entering a system off the route (rules 9 to 13 and 16 to 18) |
| `plan-from-the-dock.test.js` | `port` | Plan from the dock: where the gate map may be opened, the offers on the board at her berth and those bound for 1 system, entering a stop's system, and casting off with a route (rules 1, 4, 5, 14, and 15) |
| `plan-entries.test.js` | `encyclopedia` | Plan from the dock: where an entry's "Show on gate map" leads, and the trail set aside while the map is open (rules 6 and 7) |
| `lent-skiff.test.js` | `port` | The skiff Halvorsen lends and the ship it replaces (rules 1 to 3 and 5 of `the-lent-skiff.feature`): no engines ride along, the power drawn, a skiff as the yard built it, and a replaced ship as it was |
| `near-the-wreck.test.js` | `port` | Near the wreck: where a captain wakes after losing her ship, the port nearest the loss that she can walk off at, through the gates, a crawl, or the hyperdrive, in the ship she is about to fly, and what waking there does (rules 1 to 5, 8, and 9 of `near-the-wreck.feature`) |
| `way-back.test.js` | `flight` | A way back from deep hyperdrive jumps: which systems are her ways back and where the last jump left from, read from the log with no new field of the save, and the galley's warning when a hyperdrive target is set, and its words for a crossing of 1 day and 1 ration (rules 1, 2, and 11 of `a-way-back.feature`, and rule 5 of `the-right-word.feature`) |
| `cryo.test.js` | `port` | Cryobeds and hibernation (`cryobeds-and-hibernation.feature`, rules 1 to 17 and 22, each titled with its rule): the module's price and beds, the room it takes in the hold and the pod sold with it, the trade-in, who is given a bed and in what order, the peoples no bed holds, hibernation, the food those awake eat and the Galley, the ration warning, wages, morale while all sleep and on waking, the cold peoples' bunks, where deckhands and passengers come from, and older careers |
| `gui-*.test.js` | the whole page | The GUI itself: the difficulty button, the pause on gate exit, the sound button, the save key (`gui-galactic-saves.test.js`, rule 24), older and newer saves in the browser (`gui-save-migrations.test.js`), the captain's papers window (`gui-who-you-are.test.js`, rules 6 and 7 of `who-you-are.feature`), where the gist of an encyclopedia link stands (`gui-gist.test.js`), the gate map over the dock (`gui-dock-map.test.js`, rules 2 and 8 of `plan-from-the-dock.feature`, and the galley's warning as a second toast, from rule 11 of `a-way-back.feature`), what the insurer's offer says of a lent skiff (`gui-lent-skiff.test.js`, rule 4 of `the-lent-skiff.feature`), where she wakes and that the game holds still while the offer is open (`gui-near-the-wreck.test.js`, rules 6 and 7 of `near-the-wreck.feature`), the graphics modes, Astra and Classic, switched in the menu, on the title screen, and with L (`gui-graphics.test.js`, rules 1 to 6 of `two-looks.feature`), how Astra paints and what each look draws, on a canvas with a pixel buffer (`gui-astra.test.js`, rules 7 to 12), and what the outfitter, the crew console, and the summary on arrival say of cryobeds (`gui-cryo.test.js`, rules 18 to 20 of `cryobeds-and-hibernation.feature`), the way back on the gate map: the view the side panel leaves clear, picking visited systems, the arrows and their marks, their places along the edge, clicks and the D-pad on them, and the Encyclopedia's box, with the page given real text widths and tried at 7 window sizes from 320 by 568 to 1600 by 900 (`gui-way-back.test.js`, rules 3 to 10 and 12 of `a-way-back.feature`, and that pointing at a dot does not change what a click there picks), where the names on the gate map stand, in which of 4 places and in what order, which are left out, that they keep their sides while the map turns, the help lines (at every width from 320 px to 1400 px, in the story's words), scale, a message, the core's marker kept clear of the heading and the scale, and no name outside the gate network for a visited system (`gui-map-names.test.js`, rules 17 to 24 of `nothing-in-the-way.feature`), where the Tactician's marks stand on the screen: a ring's line, its words and where they are left out, the Tactician's line under her ship, and the third line of a Sweep-shy ship's row (`gui-mind-your-distance.test.js`, rules 6 and 7, and the screen parts of rules 5, 8, 15, and 18 of `mind-your-distance.feature`), that no 10 seconds of a ship's wait or of her first in a system runs while a window or a panel holds the world (`gui-room-at-the-gate.test.js`, rule 24 of `room-at-the-gate.feature`), and where the flight view writes its hints and readouts, on a canvas that notes each word (`gui-keys-in-brackets.test.js`, rules 1, 3, and 7 to 10 of `keys-in-brackets.feature`), and what the flight view and the panels keep clear: the target box's lines, the no-go ring's words, the prompt while the hyperdrive spools and beside the bars, the market on a phone (read from `style.css` as a browser would at each width), the panel that stays where it was scrolled (the dock, the captain's console, and the pause menu), the open tab in sight, the D-pad in the market among the fixed tabs and footer, the Tactician's words and line against the ring's words, and the species' description with its room at every width (`gui-nothing-in-the-way.test.js`, rules 1 to 16 of `nothing-in-the-way.feature`) |
| `custom-hail-key.test.js` | `encyclopedia`, `port` | A people's custom names the hail key of the controls in her hands, keyboard or gamepad, wherever it is told (the last sentence of rule 3 of `keys-in-brackets.feature`): a species' entry in the Encyclopedia Galactica and the cantina's word of advice; `customText()` itself and the Tactician's and the Encyclopedia's lines are in `mind-your-distance.test.js` |
| `keys-in-brackets.test.js` | `flight`, and the scripts read as text | Keys in square brackets, the rules that need no page (rules 2 and 4 to 6 of `keys-in-brackets.feature`): no text in a script names a key in round brackets or bare, a combination's buttons each in brackets, F as the 1 key that docks, lands, and boards with the scan's "Board with [F].", and the 24 wordings that changed |
| `harness.test.js` | the whole page | The harness: the page, the clock, the canvas, and a part on its own |
| `fits-in-memory.test.js` | none: `tests/fixtures/memory/play.js` plays a bare part in a process of its own | One full test run fits on a small computer (`fits-in-memory.feature`, each test titled with its rule): the worker's 700 MB, the record written and let go every 10 pages (and never inside a story), the same coverage as if it were kept whole, the 3 minutes of a program and of a screen's step, and the syntax stage reading every script in one go and naming one it cannot read; also real stories played by one worker, which writes at least two records, the only call of `storyEnded()` being in `world.js`'s After hook, `run-tests.sh` giving the stories `LIGHTLAG_RECORD` and never `NODE_V8_COVERAGE`, `harness.shared()` and `forget()`, and a game kept across stories being an error |

Only a test of the GUI itself (a button, a panel, a setting the browser remembers) loads the
whole page, with `load()`, and its file is named `gui-<subject>.test.js`. The story
`tests/stories/one-part-at-a-time.feature` fails a run in which any other file of unit tests
loads the whole page. `UNIT_TESTS=tests/unit/galaxy.test.js ./docker-test.sh --quick` runs one
file's tests.

### A rule of flight or society

A rule of the game with a number in it (what a shot takes from a shield, when a warhead arms, what a
courier is paid) gets a unit test of its own, named for the rule in a plain sentence that holds the
number. It goes in the rules file for its subject, `tests/unit/rules-<subject>.test.js`: so far
combat, missiles (with flak), mutiny, hyperdrive, contracts, pilot, cook (with the deckhand's), and
papers. The story `rules-one-at-a-time.feature` lists every rule of the first five and of the papers
(`a-pilot-at-the-helm.feature` lists the pilot's, `a-cook-in-the-galley.feature` the cook's, and
`a-hand-in-the-galley.feature` the deckhand's, both of these in `rules-cook.test.js`; the cook's
ninth rule is about the cantina, so its test loads the port's part with `part('port')` from
`tests/harness.js`). The run fails if a rule has no passing test of exactly that name, or if a rules
file holds a test that no story lists for that file. So a new rule means a new line in the story,
and a test whose title is that line.

`tests/rules.js` sets the scene without a page: `flight()` is a ship in open space with the
folders up to `js/flight` loaded, and `society()` is the galaxy alone with those up to
`js/society`. Each makes one galaxy for the file, and `rule(name, fn)` gives every test a fresh
start in it. In the game, `KIT` has the pieces a test needs, such as `KIT.ship()` for another
ship off the bow and `KIT.posted()` for every contract on the boards nearby. Check each number
in one test only, so that a wrong number fails the test named for its rule and no other.

The last scenario of the story proves that: it runs a rules file on a copy of the game with one
number changed as it loads, and expects exactly one test to fail. To try a number by hand:

    RULES_EDIT='[{"file":"js/flight/missiles.js","from":"ARM_DIST = 300","to":"ARM_DIST = 200"}]' \
      node --test tests/unit/rules-missiles.test.js

`./docker-test.sh` hands `RULES_EDIT` (and `UNIT_TESTS`) on to the container, so the same edit works there.
