Feature: Ternary star systems
  Rarer still are systems of three bound suns (about one ordinary system in thirty): a close
  pair wheeling at the centre with the planets circling them, and a third sun on a wide,
  slow orbit out beyond the planets, so that crossing the system means passing all three.

  Background:
    Given Amara Nwosu, a new captain in galaxy 21
    And she carries plenty of food
    And she has cast off from the capital

  Scenario: Ternary systems are rarer than binaries
    When the navigator surveys every system within sixteen jumps of the capital
    Then at least one of them has three suns
    And ternary systems are fewer than binary systems

  Scenario: Straight to a ternary system
    When she enters the cheat code "goto ternary-system"
    Then she is in the nearest ternary system, beside one of its gates
    And no days have passed
    And the system shows three suns, and the system panel names all three

  Scenario: A close pair and a distant third sun
    When she enters the cheat code "goto ternary-system"
    Then two suns orbit close together at the centre
    And the third sun orbits far out, beyond every planet
    And every gate stands clear of the third sun's orbit

  Scenario: Quest: stargazers cross a ternary system
    Given a ternary system with at least two gates lies within sixteen jumps
    And a job board near it offers to fly stargazers across it
    When she takes the job and travels there gate by gate
    And she flies past each of the three suns within two AU
    Then the stargazers marvel at each sun as she passes it
    When she leaves the system through a different gate from the one she came in by
    Then the contract is fulfilled and she is paid

  Scenario: Leaving before seeing all three suns pays nothing
    Given a ternary system with at least two gates lies within sixteen jumps
    And a job board near it offers to fly stargazers across it
    When she takes the job and travels there gate by gate
    And she flies past only the close pair
    And she leaves the system through a different gate
    Then the stargazers are disappointed and the contract is still open
