Feature: Cheat codes
  Trying out a big ship or a new weapon shouldn't take weeks of hauling. The pause menu
  has a box for cheat codes that stage the conditions at once. A career that uses one is
  marked as a cheat in its log for good.

  Background:
    Given Rosa Lindqvist, a new captain in galaxy 21
    And she has cast off from the capital

  Scenario: Money on demand
    When she enters the cheat code "credits 500000"
    Then her purse holds 500,000 credits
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

  Scenario: Changing what a faction thinks of her
    Given she has plenty of food
    When she enters the cheat code "standing home -100"
    Then her own civilisation thinks she is hostile
    And one of its stations refuses to let her dock
    When she enters the cheat code "standing home 80"
    Then her own civilisation thinks she is honoured
    And that station lets her dock

  Scenario: Invincible against three raiders
    When she enters the cheat code "invincible"
    And three raiders close in and fire on her for twenty seconds
    Then her hull and shields are untouched
    When she enters the cheat code "invincible off"
    And the raiders keep firing for five seconds
    Then her hull has taken damage

  Scenario: Invisible to a raider, until she opens fire
    When she enters the cheat code "invisible"
    And a raider is 300 metres away
    Then the raider pays her no attention for ten seconds
    When she fires her guns
    Then the raider sees her and turns on her

  Scenario: Spawning a hostile ship
    When she enters the cheat code "spawn raider"
    Then a raider appears within 1,000 metres
    And it is hostile to her
    When she enters the cheat code "spawn kesh"
    Then a Kesh trader appears within 1,000 metres
    And it is hostile to her, though the Kesh themselves are not

  Scenario: Spawning asteroids to mine
    When she enters the cheat code "spawn asteroids"
    Then a field of at least 8 asteroids surrounds her
    When she lines up on the nearest one and mines it to pieces
    Then raw ore is drifting there for her to pick up
