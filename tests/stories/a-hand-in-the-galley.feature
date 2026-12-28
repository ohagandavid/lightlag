Feature: A hand in the galley
  A Galley does more with a pair of hands in it. Now, when there is a Galley aboard, no cook,
  and at least 1 deckhand, a deckhand works it, with no order to give and nothing to pay for: a
  crate feeds 12 mouths a day, between the 8 of a Galley alone and a cook's 16, still rounded up
  to whole crates. A deckhand is no cook, so a fed crew's morale settles at 80, as it does with
  any Galley, and never at a cook's 90. The deckhand still draws 5 cr a day, keeps a berth,
  eats, and counts toward the hull's minimum crew.

  It happens by itself, so it changes the same day a deckhand, the cook, or the Galley comes or
  goes. A Galley with only officers aboard and no cook still feeds 8 to the crate; with a cook
  it feeds 16, whoever else is aboard; with no Galley a crate feeds 4. So 12 mouths eat 3
  crates a day, 2 with a Galley and no deckhand, and 1 with a deckhand or a cook; 40 mouths eat
  10, 5, 4 with a deckhand, and 3 with a cook. The ration warning on entering a gate counts it.

  The game says so in four places. The console's crew page says of the deckhands, while it is
  so, "One works the galley, where a crate feeds 12 a day". The outfitter's Galley reads "With
  a Galley a crate feeds 8 a day, 12 with a deckhand to work it, and 16 with a cook. A fed
  crew's morale settles at 80, or 90 with a cook." The Deckhand's description reads "Crews the
  ship, and works the Galley when there is no cook". And the console's cargo page, which always
  said "about one unit per four people a day", now gives the number for the ship as she is:
  "one crate feeds 12 a day aboard this ship", or 4, 8, or 16.

  The rules this story adds are listed in its last scenario. Each has a unit test titled with
  the rule, in tests/unit/rules-cook.test.js, alongside the cook's nine (whose eighth holds the
  ration warning to what the crew will eat, a deckhand's galley included): that file's subject
  is who works the galley. Each test loads only the part of the game its rule lives in, and no
  page.

  Background:
    Given Ilse Varga, a new captain in galaxy 21

  Scenario: A deckhand works the galley unasked, and saves a crew of 11 two crates a day
    Given Ilse takes command of an Atlas Freighter
    And she has 11 deckhands, 10 crates of food staples, 2,000 credits, and a crew morale of 50
    When a day passes
    Then the crew have eaten 3 crates of food staples
    When a Galley is fitted to her ship
    And a day passes
    Then the crew have eaten 1 crate of food staples
    And she has paid 55 credits in wages
    And the console's crew page says of her deckhands "One works the galley, where a crate feeds 12 a day"

  Scenario: With no deckhand to work it, a Galley feeds 8 to the crate the same day
    Given a Galley is fitted to her ship
    And she has cast off from the capital
    Then the console's cargo page says "one crate feeds 12 a day aboard this ship"
    When she dismisses her deckhand from the console
    Then the console's cargo page says "one crate feeds 8 a day aboard this ship"
    And the console's crew page says nothing of the galley

  Scenario: A ship with no Galley aboard hears nothing of one
    Given a pilot, Ines Vidal, has signed on
    And she has cast off from the capital
    Then the console's crew page says nothing of the galley

  Scenario: A deckhand's cooking lifts nobody's spirits past a Galley's 80
    Given Ilse takes command of an Atlas Freighter
    And a Galley is fitted to her ship
    And she has 3 deckhands, plenty of food, 5,000 credits, and a crew morale of 80
    When 30 days pass
    Then the console shows a morale of 80
    And the crew's morale leaves the ship's performance at 100%

  Scenario: With a deckhand in the galley, a crate a day is enough for a crew of 11 to cross a gate
    Given Ilse takes command of an Atlas Freighter
    And a Galley is fitted to her ship
    And she has 11 deckhands
    And her hold has one crate of food staples for each day of the crossing ahead
    When she gives the order to jump
    Then she is not warned that the galley holds too few rations

  Scenario: The Encyclopedia says what a deckhand does in a galley
    Given she has cast off from the capital
    When she presses I and looks up the Deckhand
    Then the entry describes the Deckhand as "Crews the ship, and works the Galley when there is no cook"

  Scenario: The rules of a deckhand's galley, each with a test named for it
    When the unit tests in tests/unit/rules-cook.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | With a Galley, no cook, and at least 1 deckhand aboard, a day's food is one crate for every 12 of the crew and passengers, or part of 12 |
      | A deckhand leaves the Galley to a cook, and with no Galley aboard a deckhand feeds nobody: either way the crew eat as they would with officers in the deckhands' berths |
      | A deckhand working the Galley leaves a fed crew's morale closing on the same mark as a Galley alone, and still draws pay, eats, and counts toward the hull's minimum crew |
      | The day the last deckhand leaves, a Galley with no cook feeds as one with only officers aboard, and the day one signs on it feeds as one with a deckhand |
