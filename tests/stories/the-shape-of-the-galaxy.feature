Feature: The shape of the galaxy
  Every galaxy grows from its settings. Its size, type and age shape the stars; peoples
  and governments fill the gate network; links wear out where nobody keeps them up.
  These stories survey whole galaxies, so most need no captain.

  Scenario: Size, type and age shape the stars
    When the generator builds six galaxies from seed 3 and samples their stars
    Then a galaxy of a trillion stars is more than 100 times as wide as one of 10 thousand
    And an elliptical galaxy is a swarm more than three times as thick as a spiral's disc
    And a young irregular galaxy is poorer in metals than an ancient spiral, by more than 0.3
    And it has more than three times the share of hot blue and white stars
    And the ancient spiral has more giants, white dwarfs and neutron stars

  Scenario Outline: Who governs the gate systems of <galaxy>
    When the generator surveys the gate systems of <galaxy> from seed 21
    Then system governments hold more than twice as many worlds as empires do
    And empires and alliances still exist
    And fewer than 5% of gated systems are rogue planets
    And fewer than 25% of gate systems are wild or primitive
    And some claimed systems are empty or abandoned

    Examples:
      | galaxy            |
      | a young galaxy    |
      | an ancient galaxy |

  Scenario: Young civilisations share their systems more often
    When the generator surveys the gate systems of a young and an ancient galaxy from seed 21
    Then systems with several governments are more than half as common again in the young galaxy

  Scenario: Natives, migrants and conquerors
    When the generator looks at the peoples within eight jumps of the start of galaxy 31
    Then more than 30% of the inhabited systems hold more than one species
    And there are natives, migrants and settlers
    And some natives have been annexed or conquered
    And on some worlds two species share dominance
    And at least 6 of the 26 major species live within eight jumps of the start

  Scenario: Gate links decay where nobody keeps them up
    When the generator builds galaxy 41 twice, once with well-kept gates and once with crumbling ones
    Then the links of the well-kept galaxy are in better shape, by more than 0.05
    And a maintained link does not decay in 300 days
    But an unmaintained link in the crumbling galaxy does

  Scenario: No captain sees more than a sliver of the galaxy
    Given Ines Okafor, a new captain in galaxy 5
    And she has cast off from the capital
    When she opens the map and glides out to the whole galaxy
    Then the galaxy holds over a thousand gated systems for every one she has visited
    And counting them again from scratch gives the same number

  Scenario: The galactic core stays marked however the map is turned
    Given Noor Haddad, a new captain in galaxy 5
    And she has cast off from the capital
    When she opens the map and turns it right round, close in and then far out
    Then the galactic core keeps its orange crosshair all the way round, close in and far out
    And on each turn the core passes both in front of her own system and behind it
