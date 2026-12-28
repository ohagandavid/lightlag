# Save schema migrations

## Goals and compatibility

Keep a captain's career across changes to the shape of the saved data. Version
the data independently from the browser storage key or the galaxy generator.
Both exported base64 JSON and browser autosaves use the same migration path.

| Data version | Meaning | Policy |
| --- | --- | --- |
| 1 | Original fixed 56-star galaxy | Refuse; IDs cannot be reliably translated. |
| 2, no gen.species | Galaxy before the peoples were redrawn | Refuse with the existing explanation; do not invent a new home or species. |
| 2, gen.species present | Compatible procedural galaxy | Migrate to schema 3. |
| 3 | Current, explicit career schema with every field filled in | Validate and load directly. |
| >3 | A newer game wrote this career | Refuse with an upgrade message; do not downgrade. |

The browser key stays `lightlag.save.v3`. The historical suffix is a storage
namespace, not the schema version. The older keys are never read or removed.
New careers and subsequent saves use `v: 3`. The export remains a base64
encoded UTF-8 JSON career object, so no additional wrapper is required.

## Pipeline

1. Decode JSON at the GUI boundary (browser or imported text).
2. `migrateCareerSave(raw)` in `js/flight/save-schema.js` checks the version and
   rejects incompatible, future, and malformed saves. It makes a JSON copy;
   the caller's data and the live game are not mutated.
3. A registry of one-step migrations transforms the copy from its version to the
   next. Each migration increments `v` exactly once. Version 2 to 3 gathers
   the old loader's defaults for missing logs, ledgers, routes, gates, gravity
   HUD, wards, hangar craft, gate kits, and missile magazines, and sets
   credits an old cheat left as null to 0. Existing data
   (including unknown extension fields) is preserved. Do not reroll a galaxy
   or invent a captain, cargo, credits, or history.
   Three fields joined version 3 before any version 3 save was released, so a
   save of version 2, or a version 3 save made before they joined, may lack
   them. One small function, `fillJoinedFields` in `js/flight/save-schema.js`,
   fills them in for every version, after the steps above and just before the
   check: a missing `stops` becomes the last system of the route (or an empty
   list with no route), a missing `cryo` becomes 0, and a missing
   `handSpecies` becomes an empty list. The loader (`applySave`) holds no
   defaults of its own.
4. Validate structural invariants used by the loader: galaxy settings, current
   system ID, hull/species, numeric ship state, equipment, and container types.
   `route` and `stops` must be lists of system ids, `cryo` a whole number of 0 or
   more, and `handSpecies` a list (a hole in it, saved as null, is allowed).
   This is not a full semantic validator for every possible career field.
5. Activate a candidate career, rebuilding the deterministic galaxy and links.
   Every system the career names (where she is, and each of her route and stops)
   must exist in that galaxy: a well-formed id that names no system refuses the save.
   Keep the previous U, G, P, F, and PORT until successful. If activation fails,
   restore those references and flight/port state. Suppress the save notice
   during entry, so a half-loaded career cannot overwrite browser storage.
   A failed activation can consume random draws or invalidate transient GUI
   caches; it does not replace the existing career.
6. On successful browser load or import, autosave the current schema. Before
   replacing a compatible schema-2 browser save, copy the exact original text to
   `lightlag.save.v3.pre-schema-3`. If backup or primary storage fails, leave the
   prior primary save intact (subject to browser storage guarantees), and tell
   the captain to export. The backup is one slot, holding the last
   schema-2 text that was replaced, not general save history or a second career slot. Imports remain independently
   recoverable from the exported text. A future-version primary save is not
   overwritten by autosave. A captain whose career is not being saved, for either
   reason, is told so once, and once more after a new game, a load, or a save that worked.

## Future schema changes

1. Increase CAREER_SCHEMA by one. Add a migration under the previous version,
   modifying only the private JSON copy and updating its v. Keep every supported
   step; never use the game's random stream, live state, browser, or clock.
2. Update the current schema validator and the new career's first state if needed.
   Add a migration-backup key for the new transition before writing upgraded
   local data. Keep old keys if historical recovery is needed.
3. Add a fixture or construct a real legacy career in a test. Test migration,
   idempotence, preservation of player progress, refusal of newer versions,
   malformed data, failed activation, and successful export/import.
4. Treat changes to procedural generation separately. A schema migration
   cannot by itself preserve a galaxy whose stable identifiers have changed;
   such a change needs a verified ID mapping or a separately versioned generator.

## Verification

`./docker-test.sh --story "(saved|exported|legacy|newer) career|kept in the save|[Ss]aves? from (before|the first)"`
runs the stories of saved careers; `./docker-test.sh` runs the full suite. The migration unit tests load
only the flight part, and the port part for a load that fails while docked. GUI tests exercise browser storage, backup, and import.
