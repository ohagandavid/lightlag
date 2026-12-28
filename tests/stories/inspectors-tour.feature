Feature: An inspector's tour
  Sela Moreau opens every screen a captain can reach and reads it, looking for words the
  game should never show: "undefined", "NaN", "null", "Infinity" or "[object Object]".

  Scenario Outline: Every desk of every port within five jumps of the capital of galaxy <galaxy>
    Given Sela Moreau, a new captain in galaxy <galaxy>
    And she flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And a Kesh gunner has signed on
    And she has 300,000 credits and plenty of food
    When she docks at every port within five jumps, opens every desk, and looks at the gate map over the dock
    Then every screen read cleanly

    Examples:
      | galaxy |
      | 7      |
      | 424242 |

  Scenario: The console, the encyclopedia, the map, the menu, and the title screens
    Given Sela Moreau, a new captain in galaxy 9
    And she carries 3 crates of raw ore
    And she has met everyone within six jumps and learnt their etiquette
    And she has cast off from the capital
    When she opens every page of the captain's console
    And she opens the menu, then the help
    And she looks at every system within seven jumps on the map, then out at the whole galaxy and back
    And she starts a new game from the menu and designs a young elliptical galaxy of a trillion stars from the seed "hello"
    Then every screen read cleanly

  Scenario: Number keys open the dock's desks, and Escape casts off
    Given Sela Moreau, a new captain in galaxy 9
    When she presses 2
    Then the market tab is open
    When she presses Escape
    Then she is flying
