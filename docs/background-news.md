# Background news: design and implementation

## Purpose

A captain should arrive in a place with a past, even if nobody has generated its
planets or flown there before. The existing detailed news generator follows the
captain (six jumps); keep it for immediate incidents, wars, peace, and gate wear.
Add a second, coarse layer of independently evolving news, not a second galaxy
simulation or a new real-time clock.

## The aggregate model

* Space is partitioned into fixed 100-light-year cubes. The calendar is partitioned
  into 60-day epochs, starting at day zero. A hash of the galaxy seed, cube coordinates
  and epoch selects a regional event theme from the existing news catalogue.
* Each inhabited system has one potential incident per epoch. A separate seeded draw
  chooses whether the incident occurs (core 20%, settled 12%, colony 9%),
  its day, and its kind. A quarter of incidents use the shared regional theme; the
  others use the normal catalogue weights. Non-inhabited and non-communicating
  systems do not originate these reports, and nor do outposts, which have no government. The probability is a design parameter,
  not a calibrated estimate of real-world incident rates.
* No epoch, cube, or system is advanced in a loop over the entire galaxy. The history
  is an implicit function of seed, coordinates, system ID, and epoch. It can be
  reconstructed on arrival, independent of the captain's route, save/load, or
  the number of days the game has been running. Incidents have stable IDs
  (`bg:<system id>:<epoch>`), not the mutable local event sequence.
* Background kinds are famine, plague, boom, festival, accident, drought,
  breakthrough, glut, and pirates. They use the catalogue duration, text, and market
  multipliers. Persistent war/peace and gate damage remain in the existing detailed
  simulation; reconstructing them would require a causal political and infrastructure
  ledger, and is deliberately outside this first implementation.
* A report only becomes visible to the captain once existing `knows`/ `newsLag`
  permits it (or the captain carries it). The source knows immediately. The normal
  news system models ship departures and hyperlight; the regional theme is correlated
  event generation, not an instantaneous news broadcast. A hailed ship passes on only
  detailed events: these reports never come early.

## Budget, and what enters the ledger

At system entry, docking, and each non-transit daily tick, query the current system
and up to 11 systems in its two-hop neighbourhood (bounded breadth-first search).
Read at most five epochs per source, covering the last 200 days. Each candidate
is zero or one incident. Only reports that have arrived are added to the existing
career event list, which keeps its normal expiration policy (duration plus 140 days).
A report is added at most once per retention period. A discovered report can be
carried elsewhere, sold, displayed, and used normally. The player is not told about
events outside the ledger merely by moving the map cursor.

The current system's market also queries its own implicit history; combine this with
the detailed event list by ID so observing an incident cannot apply its multiplier
twice. This allows local prices to reflect the background even when a market is
queried before the report enters the ledger. A 256-entry FIFO cache on the generated
universe stores both hits and misses; it is not saved. Save data needs no new field
or version: reports in the ledger already fit the existing event schema. Old careers
acquire this additional history back to the current 200-day window, not before day
zero. The separate seeded random stream never consumes the game's mutable R.

Worst case per background feed refresh: 12 sources × 5 epochs = 60 candidate lookups,
at most 12 source systems considered for route searches and at most 256 cached
candidate records across the universe. Existing bounded graph search and system
generation are reused. The number of stars and the age of the career do not enter
these work bounds. The actual time for a cold graph search depends on local gate
density; this is a work budget, not a measured frame-time guarantee. Observed events
occupy the existing save ledger until expiry; its size depends on play and local war
history, not the total number of stars. Distant sources outside the sampled
neighbourhood are not proactively imported into the local feed; their own histories
remain reconstructible when visited. The feature does not simulate every ship or
track global totals of events.

## Acceptance stories

* An unvisited system's background incident exists independently of the captain's
  location, observation order, and cache eviction.
* Its occurrence, ID, text, and duration reproduce from the same seed and epoch.
* News cannot reach a destination before the existing lightlag, and a captain can
  carry a report ahead of it. Only observed reports enter the career's news list.
* An active background event changes the affected market once, not twice when it
  becomes visible; it stops affecting prices when it expires.
* A very old career and a trillion-star galaxy still inspect only the fixed
  neighbourhood and lookback. Repeated refreshes do not duplicate records.
* Older saves remain readable; the transient candidate cache need not be saved.

## Verification

Run `./docker-test.sh --story "Background news|background news|background incident"`
and `./docker-test.sh` before merging. The unit tests in
`tests/unit/background-news.test.js` cover deterministic generation, bounded queries,
arrival and expiry, saving, and market effects. Run the full suite to check integration and
review any intentional screenshot differences; the generated design document is
not regenerated by this change.
