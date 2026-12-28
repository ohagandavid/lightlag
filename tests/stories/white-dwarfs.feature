Feature: White dwarfs
  White dwarfs already shine dimly across the galaxy, the cooling cores of old suns. Now
  they can be visited at once with a cheat code, and some of them shelter the oldest people
  in the galaxy: an ancient race that has lived on in the waning light of its own dying star
  for billions of years. A white dwarf's pull is no worse than an ordinary sun's, so the
  gravitic-assist HUD doesn't ring it, but flying through one is not like skimming a sun:
  its degenerate matter tears at the hull straight through the shields.

  Background:
    Given Hana Sato, a new captain in galaxy 21
    And she carries plenty of food
    And she has cast off from the capital

  Scenario: Straight to a white dwarf
    When she enters the cheat code "goto white-dwarf"
    Then she is in the nearest white dwarf system, beside one of its gates
    And no days have passed
    And the gravitic-assist HUD draws no no-go ring around the star

  Scenario: Flying through a white dwarf damages the hull through the shields
    When she enters the cheat code "goto white-dwarf"
    And she flies straight through the white dwarf
    Then her hull has taken damage even though her shields were up
    And the game warns her of degenerate matter

  Scenario: An ancient race lives in the waning light of some white dwarfs
    When the navigator surveys every system within sixteen jumps of the capital
    Then at least one white dwarf is home to the ancient race
    And their settlement orbits close to the dim star, where its light is still warm

  Scenario: Quest: visit the ancient race at their white dwarf
    Given a white dwarf with the ancient race lies within sixteen jumps
    And a job board near it offers to carry a historian to visit them
    When she takes the job and travels there gate by gate
    And she docks at the ancient race's settlement
    Then the elders receive the historian and tell of their sun when it was young
    And she is paid, and her encyclopedia records the meeting with the ancient race
