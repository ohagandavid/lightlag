Feature: A place for everything
  The game's code is laid out to a plan. Each part of the game has a folder of its own under
  js/, and the folders build on one another in one direction only, so the galaxy creator, the
  in-system map generator, and the whole game without its GUI each run on their own. Every
  ship, item, celestial object, and crew role is an entry in one catalogue. No script is
  longer than 300 lines. Nothing about how the game plays changes: a seed makes the galaxy it
  always made, old saves load, and every screen looks as it did.

  Scenario: Each part of the game has a folder of its own
    Then the game's scripts are kept in these folders, and nowhere else but js/main.js
      | folder          | holds                                                                             |
      | js/core         | the toolbox: maths, seeded random numbers, names, and the notice board            |
      | js/catalog      | every kind of thing in the game, as data                                          |
      | js/galaxy       | the galaxy creator: its shape, gated systems, gate network, and peoples           |
      | js/system       | the in-system map generator: suns, worlds, settlements, and gates                 |
      | js/society      | the living galaxy: news and wars, markets, contract boards, and gate upkeep       |
      | js/flight       | the captain's ship and the space round it: crew, combat, gates, and capital ships |
      | js/port         | what happens in port and on the ground: trade, hiring, yards, and expeditions     |
      | js/encyclopedia | the Encyclopedia Galactica: what a captain can look up, and what leads where      |
      | js/render       | drawing space on the canvas                                                       |
      | js/gui          | all the player reads and presses: HUDs, gate map, panels, controls, and sound     |
    And the page loads every one of them, each folder after the folders it builds on
    And no script is longer than 300 lines

  Scenario: The plan is written down where the next session will read it
    Then js/README.md says what each folder holds and what it may build on
    And CLAUDE.md sends every new task there before it adds a script

  Scenario: The galaxy creator runs on its own
    Given the toolbox, the catalogue, and the galaxy creator, with nothing else and no page
    When they create galaxy 21
    Then it is the galaxy the whole game makes from seed 21: the same start, the same empires, and the same gates

  Scenario: The in-system map generator runs on its own
    Given the toolbox, the catalogue, the galaxy creator, and the in-system map generator, with nothing else and no page
    When they map the starting system of galaxy 21 and every system within three jumps
    Then every map has the suns, worlds, settlements, and gates the whole game gives it

  Scenario: The game plays with no GUI at all
    Given every folder but js/render and js/gui, with no page
    When a new captain in galaxy 21 docks at the capital, buys 5 crates of food staples, signs on a deckhand, casts off, and flies for a minute
    Then the hold, the crew, the purse, and the calendar all show it

  Scenario: Only the GUI and the drawing code touch the page
    Then no script outside js/gui, js/render, and js/main.js touches the page, the canvas, the speakers, or the browser's storage
    And none of them calls a panel, the gate map, or the camera by name: they post to the notice board, and the GUI reads it

  Scenario: Every ship is in the ship catalogue
    Then the ship catalogue lists the builders, the hulls for sale, the capital ships, the alien and wild hulls, and the hangar craft
    And every hull has a name, a size class, an outline, armour, shields, thrust, a turn rate, and a top speed
    And every hull for sale also has a builder, a price, engine mounts, and a missile launcher
    And every ship met in the starting system of galaxy 21 and every system within three jumps flies a hull from the catalogue

  Scenario: Every item is in the item catalogue
    Then the item catalogue lists trade goods, weapons, upgrades, facilities and modules, engines, missiles, warheads, HUDs, transit wards, and gate kits
    And every item has a name and a price to start from
    And everything for sale on the market, at the outfitter, and in the shipyard of galaxy 21's capital is in the catalogue

  Scenario: Every celestial object is in the celestial catalogue
    Then the celestial catalogue lists star classes, gravity wells, planet kinds, asteroid kinds, gate sizes, and the kinds of settlement and structure
    And every one of them has a name
    And every sun, world, moon, asteroid, gate, settlement, and structure in the starting system of galaxy 21 and every system within three jumps is of a kind in the catalogue

  Scenario: Every crew member is in the crew catalogue
    Then the crew catalogue lists the gunner, engineer, pilot, xenolinguist, tactician, medic, cook, deckhand, marine, and resident
    And every one of them has a name, what they do aboard, and what they cost or pay each day
    And everyone offered for hire in the cantina of galaxy 21's capital has a name, a people, and a role from the catalogue
    And everyone signed on there, or by cheat code, is the same kind of record
