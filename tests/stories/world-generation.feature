Feature: World generation
  Advanced World Generation shapes the galaxy before the first flight: its type, its
  age, how many stars it has, how crowded it is with civilisations, and a seed that
  anyone can type in to fly the same galaxy.

  Scenario: A captain describes a galaxy and starts in it
    Given Noor Haddad is at the title screen
    When they open Advanced World Generation
    And they choose an ancient barred spiral of a million stars with sparse civilisations
    And they name the seed "my galaxy" and generate the galaxy
    Then they are docked at the capital
    And the galaxy is an ancient barred spiral of a million stars with sparse civilisations
    And its seed is the number the game makes from "my galaxy"
