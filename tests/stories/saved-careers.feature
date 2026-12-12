Feature: Saved careers
  A career is saved in the browser whenever the captain casts off or jumps, and it can
  be carried to another machine, or past another career, as a line of text.

  Scenario: A saved career comes back as it was left
    Given Noor Haddad, a new captain in galaxy 21
    And they have 12,345 credits and 3 crates of rare isotopes
    And they have cast off from the capital, which saves the game
    When they lose everything
    And they load the last save from the menu
    Then they have 12,345 credits and 3 crates of rare isotopes again
    And they are in the same system on the same day

  Scenario: An exported career survives a new one in another galaxy
    Given Noor Haddad began in an irregular galaxy of 100 thousand stars from seed 77
    And they have 12,345 credits
    And they have cast off from the capital
    When they export the career from the menu
    And they start a new career in galaxy 5
    And they cast off and import the exported text from the menu
    Then they are back in the irregular galaxy, in the same system
    And they have 12,345 credits again

  Scenario: A save from the first version of the game is refused
    Given Noor Haddad, a new captain in galaxy 21
    And they have cast off from the capital
    When they import a save from the first version of the game
    Then the game says "That doesn't look like a Lightlag save."
    And nothing has changed
