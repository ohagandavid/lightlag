Feature: A cook in the galley
  A Galley halves what the crew eat and lifts their spirits, whoever stirs the pot. Now a
  captain can hire someone who knows how: the Cook, found in cantinas like any officer, for a
  fee of 400 to 700 cr (500 cr, varied as every officer's is) and a wage of 12 cr a day. A cook
  takes a berth, eats, and draws pay like everyone aboard, and makes both of the galley's gifts
  better.

  With a cook in the galley one crate feeds 16 mouths a day, where a galley alone feeds 8, and
  12 with a deckhand working it (a-hand-in-the-galley.feature), still rounded up to whole
  crates, and a fed crew's morale settles at 90 instead of 80. Above 80 the ship performs at
  105%, so a cook's galley lifts a crew past 80 by itself, which a galley alone never does. A
  crew of 12 mouths or fewer with a deckhand among them already eats only 1 crate a day with a
  galley, so there a cook saves no food and earns the pay in morale. Against a deckhand's
  galley a cook first saves food for a crew of 13, which eats 2 crates a day before the cook
  signs on and 1 after. So 12 mouths eat 3 crates a day, 2 with a galley and no deckhand, and 1
  with a deckhand or a cook; 16 mouths eat 4, 2, 2 with a deckhand, and 1 with a cook; 40 mouths
  eat 10, 5, 4, and 3.

  One cook is enough for a galley, and a second adds nothing. A cook with no galley aboard
  helps nobody and still eats and draws pay; the console's crew page says so. A cook can't feed
  a crew from an empty hold. If the cook or the galley goes, the old rules are back the same
  day. The ration warning on entering a gate counts what a cook's galley will use. Each officer
  for hire has a 1 in 8 chance of being a cook, and the cheat code "crew cook" signs one on.
  Nothing else changes: a galley with no cook is left to a deckhand, or to nobody.

  The rules this story adds are listed in its last scenario. Each has a unit test titled with
  the rule, in tests/unit/rules-cook.test.js, which loads only the part of the game its rule
  lives in, and no page.

  Background:
    Given Ilse Varga, a new captain in galaxy 21

  # ---------- hiring ----------

  Scenario: The cantina says what a cook does
    Given a cook is looking for a berth in the capital's cantina
    Then the cantina describes the Cook as "With a Galley aboard, one crate feeds 16 a day, and a fed crew's morale settles at 90"
    When Ilse signs the cook on
    Then her crew includes a Cook drawing 12 credits a day

  Scenario: The outfitter's Galley mentions the cook
    When Ilse looks over the modules at an outfitter
    Then the Galley is described as "With a Galley a crate feeds 8 a day, 12 with a deckhand to work it, and 16 with a cook. A fed crew's morale settles at 80, or 90 with a cook."

  Scenario: A cheat code signs a cook on
    Given Ilse has cast off from the capital
    When she enters the cheat code "crew cook"
    Then she is told "A cook signs on, at 12 cr a day."
    And the cheat code's own description names the cook among the crew it signs on

  # ---------- food ----------

  Scenario: A cook halves again what a big crew eats
    Given Ilse takes command of an Atlas Freighter
    And a Galley and 2 crew quarters are fitted to her ship
    And she has 15 deckhands, 10 crates of food staples, 2,000 credits, and a crew morale of 50
    When a day passes
    Then the crew have eaten 2 crates of food staples
    When a cook, Odile Marchetti, has signed on
    And a day passes
    Then the crew have eaten 1 crate of food staples
    And she has paid 87 credits in wages

  Scenario: A small crew saves no food by hiring a cook
    Given Ilse takes command of an Atlas Freighter
    And a Galley is fitted to her ship
    And she has 3 deckhands, 10 crates of food staples, 2,000 credits, and a crew morale of 50
    When a day passes
    Then the crew have eaten 1 crate of food staples
    When a cook, Odile Marchetti, has signed on
    And a day passes
    Then the crew have eaten 1 crate of food staples
    And morale has risen

  Scenario: With a cook, a crate a day is enough for a gate crossing
    Given Ilse takes command of an Atlas Freighter
    And a Galley and 2 crew quarters are fitted to her ship
    And she has 15 deckhands
    And a cook, Odile Marchetti, has signed on
    And her hold has one crate of food staples for each day of the crossing ahead
    When she gives the order to jump
    Then she is not warned that the galley holds too few rations

  Scenario: Without the cook, the same crate a day is half what the crossing needs
    Given Ilse takes command of an Atlas Freighter
    And a Galley and 2 crew quarters are fitted to her ship
    And she has 15 deckhands
    And her hold has one crate of food staples for each day of the crossing ahead
    When she gives the order to jump
    Then she is warned that the galley holds half the rations the crew will eat

  # ---------- morale ----------

  Scenario: A cook's galley lifts the crew past 80, where the ship performs at 105%
    Given Ilse takes command of an Atlas Freighter
    And a Galley is fitted to her ship
    And she has 3 deckhands, plenty of food, 5,000 credits, and a crew morale of 80
    When 30 days pass
    Then the console shows a morale of 80
    And the crew's morale leaves the ship's performance at 100%
    When a cook, Odile Marchetti, has signed on
    And 30 days pass
    Then the console shows a morale of 88
    And the crew's morale lifts the ship's performance to 105%

  Scenario: A cook can't feed a crew from an empty hold
    Given Ilse takes command of an Atlas Freighter
    And a Galley is fitted to her ship
    And she has 3 deckhands, no food in the hold, 2,000 credits, and a crew morale of 50
    And a cook, Odile Marchetti, has signed on
    When a day passes
    Then crew morale is 44

  # ---------- one cook, one galley ----------

  Scenario: A second cook adds nothing
    Given Ilse takes command of an Ironside Cruiser
    And a Galley is fitted to her ship
    And she has 38 deckhands, 10 crates of food staples, 2,000 credits, and a crew morale of 40
    And two cooks have signed on
    When a day passes
    Then the crew have eaten 3 crates of food staples
    And her crew's morale is 43

  Scenario: A cook with no galley draws pay and helps nobody
    Given Ilse takes command of an Atlas Freighter
    And she has 11 deckhands, 10 crates of food staples, 2,000 credits, and a crew morale of 50
    And a cook, Odile Marchetti, has signed on
    And she has cast off from the capital
    When a day passes
    Then the crew have eaten 3 crates of food staples
    And she has paid 67 credits in wages
    And the console shows a morale of 51
    And the console's crew page says of her cook "No galley aboard to cook in"
    And the console's cargo page says "one crate feeds 4 a day aboard this ship"
    When a Galley is fitted to her ship
    Then the console's crew page no longer says "No galley aboard to cook in"
    And the console's crew page no longer says "One works the galley"
    And the console's cargo page says "one crate feeds 16 a day aboard this ship"

  Scenario: When the cook goes, the galley is left to a deckhand the same day
    Given Ilse takes command of an Atlas Freighter
    And a Galley and 2 crew quarters are fitted to her ship
    And she has 15 deckhands, 10 crates of food staples, 2,000 credits, and a crew morale of 50
    And a cook, Odile Marchetti, has signed on
    And she has cast off from the capital
    When she dismisses the cook from the console
    And a day passes
    Then the crew have eaten 2 crates of food staples

  Scenario: When the galley goes, the cook has nowhere to cook the same day
    Given Ilse takes command of an Atlas Freighter
    And a Galley and 2 crew quarters are fitted to her ship
    And she has 15 deckhands, 10 crates of food staples, 2,000 credits, and a crew morale of 50
    And a cook, Odile Marchetti, has signed on
    When she has the Galley removed at an outfitter
    And a day passes
    Then the crew have eaten 4 crates of food staples

  # ---------- the rules ----------

  Scenario: The rules of a cook's galley, each with a test named for it
    When the unit tests in tests/unit/rules-cook.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A Cook's usual fee is 500 cr and wage 12 cr a day, and a cook takes a berth and eats like anyone aboard |
      | With a Galley and a cook, a day's food is one crate for every 16 of the crew and passengers, or part of 16 |
      | With a Galley and a cook, a fed crew's morale closes on 90 each day, as fast as it closes on its mark without one |
      | A second cook adds nothing: two cooks feed and cheer a crew exactly as one does |
      | A cook with no Galley draws pay and eats, and food and morale go exactly as they would with one more deckhand |
      | A hungry or an unpaid day costs a crew with a cook the same morale as a crew without one |
      | The day the cook goes the Galley feeds and cheers as a Galley with no cook does, and the day the Galley goes the crew fare as a crew with neither |
      | The ration warning on entering a gate counts the same food a day as the crew will eat |
      | Each officer for hire has a 1 in 8 chance of being a cook, drawn apart from the rest, so every other candidate keeps the name, people, role, and fee they would have had |
