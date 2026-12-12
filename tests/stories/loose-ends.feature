Feature: Loose ends
  A new captain's first morning should make sense: the news she already knows is on
  her console, the station she wakes up at will let her crew aboard, the stations
  around her keep clear of the worlds they circle, and the prices she remembers are
  the prices she will actually be paid.

  Scenario Outline: The news a captain starts with is on her console from the first day
    Given Mara Okafor, a new captain in galaxy <galaxy>
    Then it is day 0
    And everything she knows about is listed in the console's News tab
    And at least one piece of news is listed there

    Examples:
      | galaxy |
      | 1      |
      | 11     |

  Scenario Outline: Every career begins at a station the crew can board
    Given Mara Okafor, a new captain in galaxy <galaxy>
    Then she is docked, aboard the station and not on a cargo tether

    Examples:
      | galaxy |
      | 3      |
      | 5      |
      | 8      |
      | 29     |

  Scenario: Stations around moons never pass through the planet below
    Given the galaxies 7, 21 and 424242
    Then no settlement circling a moon, within eight jumps of the start, ever swings inside its planet

  Scenario Outline: The best price seen elsewhere is what a sale there would pay, at any difficulty
    Given the difficulty is <difficulty>
    And Mara Okafor, a new captain in galaxy 11
    And she has seen the price of a good at another station
    When she opens the market
    Then the best price seen elsewhere for that good is what selling it there would pay on <difficulty>

    Examples:
      | difficulty |
      | Easy       |
      | Medium     |
      | Hard       |
