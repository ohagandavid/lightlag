# The game's code, and where things go

Lightlag is plain scripts: no build step, no modules. `index.html` loads every script below with
an ordinary `<script>` tag, and they all share one scope, so a name declared at the top of one
script (`HULL`, `SYS`, `PORT`, `UI`) is known to every script loaded after it. That is why the
game still starts from a double-click on `index.html`.

What keeps it in order is the folders. Each part of the game has one, the page loads them in the
order below, and **a script may use only what its own folder and the folders above it declare**.
Nothing reaches down the table for a name.

| Folder            | Holds                                                                             | May build on                                                               |
|-------------------|-----------------------------------------------------------------------------------|----------------------------------------------------------------------------|
| `js/core`         | the toolbox: maths, seeded random numbers, names, and the notice board            | nothing                                                                    |
| `js/catalog`      | every kind of thing in the game, as data                                          | core                                                                       |
| `js/galaxy`       | the galaxy creator: its shape, gated systems, gate network, and peoples           | core, catalog                                                              |
| `js/system`       | the in-system map generator: suns, worlds, settlements, who lives at them, and gates | core, catalog, galaxy                                                      |
| `js/society`      | the living galaxy: news and wars, markets, contract boards, and gate upkeep       | core, catalog, galaxy, system                                              |
| `js/flight`       | the captain's ship and the space round it: crew, combat, gates, and capital ships | core, catalog, galaxy, system, society                                     |
| `js/port`         | what happens in port and on the ground: trade, hiring, yards, and expeditions     | core, catalog, galaxy, system, society, flight                             |
| `js/encyclopedia` | the Encyclopedia Galactica: what a captain can look up, and what leads where      | core, catalog, galaxy, system, society, flight, port                       |
| `js/render`       | drawing space on the canvas                                                       | core, catalog, galaxy, system, society, flight, port, encyclopedia         |
| `js/gui`          | all the player reads and presses: HUDs, gate map, panels, controls, and sound     | core, catalog, galaxy, system, society, flight, port, encyclopedia, render |

`js/main.js` comes last: the main loop, and the title screen.

## The rules

1. **One direction.** A script uses names from its own folder and the folders above it in the
   table, never from below. The galaxy creator runs with only `core` and `catalog` loaded; the
   in-system map generator with `galaxy` added; the whole game, played from code, with everything
   but `render` and `gui`.
2. **Only `render`, `gui`, and `main.js` touch the browser.** No `document`, canvas, sound,
   `localStorage`, or timers anywhere else.
3. **The game does not call the GUI; it posts a notice.** `announce('docked', place)` in the
   game, `listen('docked', place => ...)` in the GUI (`js/core/notices.js` lists the notices).
   The game never names a panel (`UI`, `ACT`), the gate map (`MAP`), or the camera (`CAM`).
4. **The GUI holds no rules.** A button's handler in `js/gui` calls one function that does the
   work (`PORT.buy`, `PORT.hire`, `jump`) and then redraws. Prices, limits, and what changes
   belong in `js/port`, `js/flight`, or `js/society`, where they can be played without a page.
5. **Kinds of thing are data, in `js/catalog`.** A new ship, item, world, or crew role is a new
   entry in its table there; see the catalogue below.
6. **No script is longer than 300 lines.** When one grows past that, split it by subject.
7. **A new script** goes in the folder for its part of the game, starts with `'use strict';` and
   a comment saying what it holds, and gets a `<script>` tag in `index.html` among its folder's
   tags (after any script of that folder whose names it uses as it loads).

The story `tests/stories/a-place-for-everything.feature` checks all of this on every test run.

## The catalogue

`CATALOG` (`js/catalog/index.js`) gathers the tables of this folder into four families. Every
entry has an `id` and a `name`; `catalogued('ships', 'kestrel')` finds one by id.

| Family               | Shelves                                                                                                    | Tables                                                                                   |
|----------------------|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|
| `CATALOG.ships`      | builders, hulls, capitals, wild, craft                                                                     | `CORPS`, `HULLS` and `HULL`, `NPCH`, `CRAFT` (`ships.js`), outlines in `ship-outlines.js` |
| `CATALOG.items`      | goods, weapons, upgrades, rooms, facilities, engines, missiles, warheads, huds, wards, policies, gatekits  | `GOOD` (`goods.js`), `WEAPONS`, `MSIZE`, `WARHEAD` (`weapons.js`), the rest in `fittings.js` |
| `CATALOG.celestial`  | galaxies, stars, wells, planets, asteroids, gates, settlements, structures                                 | `GALTYPE` (`galaxies.js`), `STARCLASS`, `WELL`, `PK`, `ROID`, `GATECLS`, `SETTLEMENTS`, `STRUCTURES` (`celestial.js`) |
| `CATALOG.crew`       | hired, aboard                                                                                              | `ROLES`, `ABOARD` (`crew.js`); a crew member aboard is made by `crewMember(name, people, role)` |

`MESS` in `crew.js` is a rule table, not a shelf: the mouths a crate feeds and the morale a fed crew settles at,
with no Galley, a Galley, a Galley and a deckhand to work it, and a Galley and a cook.

Peoples, organisations, economies, and events are catalogue data too. The 26 major species are
rows of `SP` in `species-galactic.js`, `species-wild.js`, and `species-far.js` (each a proper name,
a common name, a body, a home, and two traits from `TRAITS` in `traits.js`, and `cold: true` for those
happiest in a cryobed); `species-roster.js` lists them (`MAJOR`, `GALACTIC`) and works out from the
traits what each people does, and from the body whether a cryobed can hold it. `species.js`
holds the minor ones (freeholders, raiders, the Vesperi, fauna). Each people who lives at a port or builds one
has a `port` descriptor of three sentences, shown in the overview; `desc` is its one line for the encyclopedia. See also `organisations.js`,
`goods.js`, `events.js`.

The story `tests/stories/the-catalogue-adds-up.feature` reads every table in this folder on every
test run: figures must be sensible numbers, prices whole credits, and sizes and classes must run
in order, and wherever one table names a row of another (`corp: 'halvorsen'`, `gives: 'ore'`)
that row must be there. A new field that names a row of another table gets a line in that story
and in `tests/stories/page/catalogue.js`.

## Where to look

- **Where the peoples live:** `js/galaxy/species.js` (sectors, who is picked where),
  `homeworlds.js` (each species' homeworld, kept or lost), and `civilisations.js` (the 8 to 10
  civilisations pinned round the start, the captain's own among them).
- **A galaxy from a seed:** `genUniverse(seed)` in `js/galaxy/create.js`; the result is `U`.
- **A system's map:** `SYS(id)` in `js/system/generate.js`: suns, worlds, settlements, gates.
- **Who lives at a port:** `js/system/residents.js`: a port's own count made whole (`wholeShares`), its
  shares as whole percentages that come to 100 (`peoplesShown`), and what the overview says of each
  people (`whoLives`); the texts are the `port` descriptors in the catalogue's `SP`. The GUI draws them in
  `js/gui/panels/dock.js`.
- **The news:** `js/society/news.js` makes detailed events near the captain and tracks who knows
  them. `background-news.js` reconstructs seed-based regional news on demand, with bounded
  time windows, source counts, and a disposable cache. See [the design](../docs/background-news.md).
- **What a ship's people expect of the captain:** `mannersOf(e)` in `js/flight/manners.js` is null for a people with no custom and for a ship that is an enemy already, else its kind of custom, its distance and speed (from the people's trait), whether a hail settles it, and whether it takes offence, asks first (and gives her 10 seconds), or lets it pass now, and the seconds left of its wait. Hail-first and Perimeter ships make room in close quarters (within `CLOSE_QUARTERS` of a gate or a dock, and everywhere for her first `ARRIVAL_SECONDS` in a system, `F.sysT`): a friend lets it pass, a stranger asks first, and in open space a friend asks and a stranger takes offence at once. A ship's wait is its own (`e.waitTo`), answered by a hail, by distance, or by a berth, a landing, or a wreck (`answerHail`, `answerStay`). A quiet ship (`e.offT`) is not waiting: its wait ends. `offend` and `etiquette` are there too; `hailee()` (`js/flight/actions.js`) is the ship a hail would reach.
- **What a Tactician marks:** `tacMarks()` in `js/flight/marks.js` (no canvas, no dice): one mark for each calm ship in radar range whose people keep a custom, with its ring, its state (calm, red, passes), its words, and its line; `tacLine()` picks the one line she reads under her ship, and `teachManners()` has her say a custom once. Every mark reads `mannersOf`. `js/gui/hud/marks.js` draws them (`markLook`, `markLayout`, `hudBoxes`, `drawMarks`, `drawTacLine`).
- **The career:** `G` (saved) and `F` (this flight only), declared in `js/core/state.js` and
  `js/flight/state.js`; `newGame`, `firstDay`, and `applySave` in `js/flight/career.js`.
- **Save migrations:** `js/flight/save-schema.js` owns the career schema, migration registry,
  and validation. `applySave` in `career.js` activates a validated copy. See [the design](../docs/save-schema.md).
- **In port:** `PORT` (`js/flight/state.js`) holds where the ship is docked and the visit's
  notes; `js/port/*.js` add what can be done there (`PORT.buy`, `PORT.hire`, `PORT.buyShip`).
  `js/port/quarters.js` (`wayAboard`) says who can go aboard: a captain whose people built the port or
  live there, or whose ship's tolerance reaches the mildest quarters any people have there
  (`quartersOf`, `js/system/residents.js`), and which quarters she goes in by.
  `js/port/wake.js` (`PORT.wakesAt`) says where a captain who lost her ship wakes: the port nearest the wreck (`F.lost`).
  `arrive(place)` docks, lands, or boards; `beginCareer(seed)` starts a game docked at the capital
  and posts the captain's papers (`captainsPapers`, `js/flight/papers.js`).
- **The autopilot:** `toggleAutopilot` (Z) and a hired pilot's flying, `pilotHelm`, in
  `js/flight/pilot.js`, with its numbers in `PILOT`; the ship's own computer flies in
  `js/flight/update.js`, and the way round a gravity well is `avoidWell` in `js/flight/gravity.js`.
- **What a captain can look up:** `ENC` (`js/encyclopedia`): `ENC.get(ref)` makes an entry (a title, a
  gist, fields of words and links, and "See also"), `ENC.list(kind)` is the index, `ENC.search` the box,
  `ENC.link(text, refs)` finds names in free text, and `ENC.open` and `ENC.back` keep the trail Back
  follows. It reads the game and never changes it; the GUI (`js/gui/panels/encyclopedia.js`) only draws it.
  What a captain knows of a system she has not visited is `isNear` (`js/society/charts.js`).
- **Graphics:** `js/gui/settings.js` restores the browser's choice of Astra or Classic.
  The renderer owns the `astra` flag in `js/render/canvas.js`. The original drawing paths
  serve Classic. The `astra-*.js` scripts draw the new scenes, sharing a bounded texture
  cache and seeded noise in `js/render/astra.js`. Keep visual randomness separate from
  flight. The two modes must leave the same next draw from `R`.
- **The screens:** one script per panel in `js/gui/panels`, the gate map in `js/gui/map`, the
  HUDs in `js/gui/hud`, and the keyboard, mouse, and gamepad in `js/gui/input`.
- **The gate map at a berth:** `PORT.mayMap`, `PORT.offers`, and `PORT.offersFor` (`js/port/offers.js`) say where it
  may open and what the board offers; `jobSystem` (`js/society/contracts.js`) says which system a contract is bound
  for; `ENC.mapOf`, `ENC.setAside`, and `ENC.takeUp` serve an entry's "Show on gate map". The GUI asks `mapOn()`
  whether the map is showing (at a berth `G.mode` stays `'dock'`), and `UI.mapOpen` and `UI.mapClose`
  (`js/gui/map/over.js`) put the screen she left away and back.

- **A route with stops:** `G.stops` and `G.route` (`js/flight/navigation.js`): `plotRoute`, `addStop`, `clearRoute`, `layRoute`
  (the fastest chain of gates for each leg), `routeStops` (jumps, gate days, and day of arrival for each stop),
  and `slack` (days to spare or late). `followRoute` strikes a stop on entering its system and runs the route afresh
  when she leaves it, or a link ahead has collapsed (`enterSystem`, `js/flight/arrive.js`); `UI.routeHTML` (`js/gui/map/route.js`) draws "Your route".
- **A way back:** `waysBack` and `jumpedFrom` (`js/flight/way-back.js`): home, and the system her last hyperdrive jump left from, read
  from `G.log` (the save holds nothing new); `galleyWarning` there is the one wording of the warning that a gate (`jump`) and a hyperdrive
  target (`hyperTarget`) give. The gate map (`js/gui/map/arrows.js`) draws them: `mapClear` is the part of the map the side panel leaves clear,
  `MAP.arrows` the arrows at its edge, and `mapPick` what a click picks, arrows included.
  The names (`js/gui/map/names.js`): `mapNameKinds` gives each system on the view its kind (own, way back, picked, route, contract or
  offer, visited, one gate away), `mapNameSpots` the 4 places round a dot, and `mapDrawNames` writes the names of some kinds in order, each
  in the first place clear of what was placed before it (the heading, the core's marker, the scale, and for kinds 4 to 7 the arrows).
- **Cryobeds:** `p.cryo` (modules), `p.handSpecies` (each deckhand's people), and `js/flight/cryo.js`: `sleepPlan` (who sleeps
  where on a jump, and the crates the awake eat), `cryoLimit` (how many modules the hold can spare), and, in `js/port/outfit.js`, `podRemoval`
  (what removing a pod leaves room for). `foodPerDay(true)` is the plan's rations; `UI` reads the plan and holds no rule.

## Trying a part on its own

`tests/harness.js` loads the whole page with `load()`, or just some folders into a bare
JavaScript context, with no page at all, with `bare()`. `part()` asks for one folder and the
folders it builds on by name, and is how the unit tests of the rules load the game
(`tests/README.md`):

```js
const { part } = require('./tests/harness');
const g = part('system'); // the same as bare(['core', 'catalog', 'galaxy', 'system'])
g.run('genUniverse(21)');
g.play(() => SYS(U.start).locs.map(l => l.name));
```
