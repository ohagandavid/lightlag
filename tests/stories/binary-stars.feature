Feature: Binary star systems
  The multiple-star groups of the crowded regions are neighbouring stars that share one big
  map and one set of gates, but each keeps its own worlds and they never orbit each other,
  so they are not binary stars. Now some systems have two suns bound together, wheeling
  round their common centre of gravity a few days per turn, with the planets circling both
  (about one ordinary system in seven). Each sun burns a ship that strays too close, and
  stargazers pay well to cross one and see the twin suns up close.

  Background:
    Given Lukas Brandt, a new captain in galaxy 21
    And he carries plenty of food
    And he has cast off from the capital

  Scenario: Binary systems are common among ordinary stars
    When the navigator surveys every system within sixteen jumps of the capital
    Then about one in seven of the ordinary stars has a second sun
    And the multiple-star groups are not counted as binary systems

  Scenario: Straight to a binary system
    When he enters the cheat code "goto binary-system"
    Then he is in the nearest binary system, beside one of its gates
    And no days have passed
    And the system shows two suns, and the system panel names both

  Scenario: The two suns orbit each other
    When he enters the cheat code "goto binary-system"
    And a day passes
    Then both suns have moved round their common centre, staying opposite each other
    And every planet orbits outside both suns

  Scenario: Either sun burns a ship that comes too close
    When he enters the cheat code "goto binary-system"
    And he is placed at rest close to the smaller sun
    Then his hull temperature becomes critical

  Scenario: Quest: stargazers cross a binary system
    Given a binary system with at least two gates lies within sixteen jumps
    And a job board near it offers to fly stargazers across it
    When he takes the job and travels there gate by gate
    And he flies past each of the two suns within two AU
    Then the stargazers marvel at each sun as he passes it
    When he leaves the system through a different gate from the one he came in by
    Then the contract is fulfilled and he is paid
