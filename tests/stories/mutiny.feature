Feature: Mutiny
  A crew that is starved, unpaid or otherwise worn down to nothing will not work forever.
  Once morale has bottomed out for three days running they start whispering, then they
  take the ship. They are decent about it: the captain goes over the side in an escape
  pod with a few days of rations, and the mutineers fly off with the hull, the cargo and
  the whole crew.

  Halvorsen Mutual's basic policy calls this barratry and doesn't pay for it. Captains
  who worry about their crews can buy a mutiny rider for their hull at any shipyard.
  With the rider, a ship lost to mutiny is replaced like a ship lost in battle, for the
  same deductible.

  Background:
    Given Tomas Reyes, a new captain in galaxy 21
    And he has 2 deckhands, no food in the hold, 100,000 credits and a crew morale of 10
    And he has cast off from the capital

  Scenario: A fed and paid crew keeps working
    Given he has 5 crates of food staples
    When 4 days pass
    Then there has been no mutiny

  Scenario: A starved crew warns, then mutinies
    When a day passes
    Then a message says the crew are muttering behind closed doors
    When a day passes
    Then a message says the ringleaders have stopped hiding it
    When a day passes
    Then the crew mutiny and the escape pod is launched
    And the stolen ship flies away from the pod
    And the insurer's offer comes up a couple of seconds later

  Scenario: Morale that recovers in time calms things down
    When 2 days pass
    And he treats the crew until morale is above 25
    And 2 days pass with food in the hold
    Then there has been no mutiny

  Scenario: The crew wait until the captain leaves port
    Given he docks at the capital
    When 3 days pass
    Then there has been no mutiny
    When he casts off
    Then the crew mutiny and the escape pod is launched

  Scenario: The basic policy doesn't cover mutiny
    Given he has 5 crates of raw ore
    When 3 days pass
    And the insurer's offer comes up
    Then it says the basic policy excludes mutiny
    When he accepts
    Then he is docked at the capital
    And he flies a used Wren Skiff
    And his hold is empty
    And he has no crew
    And he still has 100,000 credits less any wages paid

  Scenario: A mutiny rider replaces the ship
    Given he docks at the capital's shipyard and buys a Pelican Hauler
    And he buys the mutiny rider for it
    And he has cast off from the capital
    When 3 days pass
    And the insurer's offer comes up
    Then it says the mutiny rider covers the loss
    When he accepts
    Then he flies a Pelican Hauler with a sound hull
    And he has paid the usual deductible
    And he has no crew

  Scenario: The rider belongs to one hull
    Given he docks at the capital's shipyard and buys a Pelican Hauler
    And he buys the mutiny rider for it
    When he buys a Wren Skiff
    Then the shipyard offers the mutiny rider again for the new hull

  Scenario: A captain alone can't be mutinied against
    Given he has no deckhands
    When 4 days pass
    Then there has been no mutiny

  Scenario: Staging a mutiny with a cheat code
    When he enters the cheat code "morale 0"
    Then crew morale is 0
