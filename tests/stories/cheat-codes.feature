Feature: Cheat codes
  Trying out a big ship or a new weapon shouldn't take weeks of hauling. The pause menu
  has a box for cheat codes that stage the conditions at once. A career that uses one is
  marked as a cheat in its log for good.

  Background:
    Given Rosa Lindqvist, a new captain in galaxy 21
    And she has cast off from the capital

  Scenario: Money on demand
    When she enters the cheat code "credits 500000"
    Then she has 500,000 credits
    And her log says she cheated

  Scenario: Afford a large ship the honest way, with cheated money
    When she enters the cheat code "credits 200000"
    And she docks at the capital's shipyard and buys an Atlas Freighter
    Then she flies an Atlas Freighter

  Scenario: A new hull straight away
    When she enters the cheat code "hull atlas"
    Then she flies an Atlas Freighter with a sound hull
    And her pulse laser is still fitted

  Scenario: Fancy new weapons
    When she enters the cheat code "weapon plasma"
    Then a Plasma Lance is fitted in place of her pulse laser
    When she enters the cheat codes "hull lancer" and "weapon seeker"
    Then a Seeker Missiles launcher is fitted alongside the Plasma Lance

  Scenario: Straight to the cold aliens
    When she enters the cheat codes "hull atlas" and "goto ice-hold"
    Then she is docked at the nearest ice-hold on a rogue planet
    And no days have passed
    And she can host the cold aliens aboard

  Scenario: A code the game doesn't know
    When she enters the cheat code "make me rich"
    Then the game says it doesn't know that code and lists the ones it does
    And her log does not mention cheating
