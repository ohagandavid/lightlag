Feature: The toolbox answers for itself
  js/core is the toolbox every other part of the game builds on: seeded dice and hashes (RNG,
  hashStr, hash32, gauss, poisson), numbers and words as the player reads them (fmt, fmtBig,
  ago, esc, cap, genName, article, aan, plural), a little maths (clamp, lerp, hyp, angNorm, polar, dist3, hslHex),
  and the notice board (listen, announce, sfx). Until now no test asked it anything directly:
  it ran only in passing, under galaxies and markets, where a slip shows up far away as a
  strange galaxy or a broken panel. These stories load the toolbox alone, with nothing else and
  no page, and say what each tool gives back. Finer checks of the same tools (edge cases, and
  spreads over many thousands of draws) are unit tests in tests/unit/core.test.js.

  Background:
    Given the toolbox alone, with nothing else and no page

  # ---------- seeded dice and hashes ----------

  Scenario: The same seed deals the same numbers
    When two sets of dice are seeded with 21, and a third with 22
    Then the first two deal the same thousand numbers, and the third deals others
    And every number dealt is at least 0 and less than 1
    And seed 21 still deals 0.4322912215720862, 0.4470290595199913, and 0.2832840313203633 first, so a saved career wakes in the galaxy it left

  Scenario: Seeded dice draw fairly, every way the game asks
    When dice seeded with 21 make twelve thousand draws of each kind
    Then a number from 5 to 10 is never below 5 and never as much as 10
    And a whole number from 1 to 6 is each of 1, 2, 3, 4, 5, and 6 about a sixth of the time
    And a pick from a list of five is each of the five about a fifth of the time
    And a chance of 0 never comes up, a chance of 1 always does, and a chance of 0.25 comes up about a quarter of the time
    And a weighted pick from weights of 1, 3, and 0 gives the second about three times as often as the first, and never the third
    And a shuffle of four keeps all four, in each of the 24 orders about as often

  Scenario: A hash is the same for the same words, and different for different ones
    Then these words always hash to these numbers
      | words       | hash      |
      | Lightlag    | 970062011 |
      | 21, gate, 3 | 696325041 |
    And the number 21 hashes like the text "21"
    And "a" then "bc" does not hash like "ab" then "c"
    And every hash is a whole number from 0 to 4,294,967,295
    And the hashes of sixteen thousand neighbouring cells of galaxy 21 fall evenly into 16 bins
    And the plain string hash gives the published FNV-1a numbers
      | text   | hash       |
      |        | 2166136261 |
      | a      | 3826002220 |
      | foobar | 3214735720 |

  Scenario: Scattered things come in the numbers they should
    When dice seeded with 21 make twenty thousand poisson counts at each of these averages
      | average |
      | 0.3     |
      | 4       |
      | 60      |
    Then every count is a whole number, 0 or more
    And the counts average what was asked, and vary as much as poisson counts should
    And an average of 0, or less, always counts 0
    And twenty thousand bell-curve draws centre on 0, with a spread of 1

  # ---------- numbers and words as the player reads them ----------

  Scenario: Exact numbers are written whole, with commas
    Then exact numbers are written like this
      | number    | written   |
      | 0         | 0         |
      | 12        | 12        |
      | 999.5     | 1,000     |
      | 1234567.4 | 1,234,567 |
      | -1234.4   | -1,234    |
      | -0.4      | 0         |

  Scenario: Big numbers are rounded into words
    Then big numbers are written like this
      | number           | written        |
      | 999              | 999            |
      | 999.6            | 1 thousand     |
      | 1000             | 1 thousand     |
      | 1500             | 1.5 thousand   |
      | 12345            | 12 thousand    |
      | 250000           | 250 thousand   |
      | 999999           | 1 million      |
      | 1000000          | 1 million      |
      | 2500000000       | 2.5 billion    |
      | 999999999999     | 1 trillion     |
      | 3200000000000    | 3.2 trillion   |
      | 1000000000000000 | 1,000 trillion |

  Scenario: Ages are told in days
    Then ages in days are told like this
      | days | told           |
      | 0    | today          |
      | 0.4  | today          |
      | -3   | today          |
      | 1    | 1 day ago      |
      | 1.6  | 2 days ago     |
      | 13   | 13 days ago    |
      | 1400 | 1,400 days ago |

  Scenario: Anything can be written into a panel without breaking it
    When each of these is escaped and written into a page, once as text and once as a tooltip
      | text                                   |
      | Tom & Jerry                            |
      | <script>alert(1)</script>              |
      | "Quoted" and 'single'                  |
      | </dd><b onmouseover="x()">bold</b>     |
      | &amp; is already escaped               |
      | 5 < 6 > 4                              |
    Then the page shows each exactly as it was given, and gains no element or attribute from it
    And only the five characters &, <, >, ", and ' were changed
    And a number is escaped as its digits

  Scenario: Names are made up from syllables, the same for the same seed
    When dice seeded with 21 make up two thousand names
    Then each name is two or three syllables from the toolbox's list, with a capital first letter
    And the first three are "Zanan", "Morul", and "Uxzangol"
    And other dice seeded with 21 make up the same names in the same order

  # ---------- a little maths ----------

  Scenario: The maths gives the textbook answers
    Then these tools give these answers, to four decimal places
      | tool    | given       | gives   |
      | clamp   | 5, 0, 3     | 3       |
      | clamp   | -1, 0, 3    | 0       |
      | clamp   | 2, 0, 3     | 2       |
      | lerp    | 10, 20, 0.25 | 12.5   |
      | hyp     | 3, 4        | 5       |
      | angNorm | 7           | 0.7168  |
      | angNorm | -7          | -0.7168 |
      | angNorm | 1           | 1       |
    And a point 2 out at a quarter turn is at x 0, y 2
    And (0, 0, 0) and (1, 2, 2) are 3 apart
    And hue, saturation, and lightness make these web colours
      | hue | saturation | lightness | colour  |
      | 0   | 100        | 50        | #ff0000 |
      | 120 | 100        | 50        | #00ff00 |
      | 240 | 100        | 50        | #0000ff |
      | 210 | 50         | 40        | #336699 |
      | 0   | 0          | 100       | #ffffff |

  # ---------- the notice board ----------

  Scenario: A notice reaches everyone listening for it, in the order they signed up
    Given two listeners for "docked" and one for "away"
    When "docked" is posted with a place and a berth number
    Then the two "docked" listeners hear it, first signed up first, each with the place and the berth number
    And the "away" listener hears nothing

  Scenario: A notice nobody is listening for is no trouble
    When "landed" is posted with nobody listening
    Then nothing fails, and nothing is heard

  Scenario: Asking for a sound posts a notice
    Given a listener for "sound"
    When the game asks for the "dock" sound
    Then the listener hears "dock"

  Scenario: Every notice the game posts is on the board's list, and somebody is listening
    Then every notice posted or listened for anywhere in the game is on the list at the top of js/core/notices.js
    And every notice on that list is posted somewhere in the game, and listened for somewhere
    And every sound the game asks for by name is one the GUI's audio knows how to play
