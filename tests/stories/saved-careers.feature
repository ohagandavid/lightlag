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

  Scenario: Each crossing is written in full in the captain's log, and kept in the save
    Given Noor Haddad, a new captain in galaxy 11
    And they have 5,000 credits and 40 crates of food staples
    And they have cast off from the capital
    When they jump through the gate to the first neighbouring system
    Then the captain's log has one entry for the crossing, giving both systems, the days, the arrival day, the wages and the rations eaten
    When they lose everything, the captain's log included
    And they load the last save from the menu
    Then the entry for the crossing is back in the captain's log, exactly as it was
    And the console's Log tab shows it, marked as a crossing

  Scenario: Saves from before the full captain's log still load
    Given Noor Haddad, a new captain in galaxy 11
    And they have cast off from the capital
    When they import their career as the game saved it under "lightlag.save.v3", with no captain's log
    Then the career loads, and the console's Log tab opens cleanly
    When they import their career with a log of one plain entry, "Bought a thing." on day 3
    Then the console's Log tab shows "Bought a thing.", and nothing else

  Scenario: A save from the first version of the game is refused
    Given Noor Haddad, a new captain in galaxy 21
    And they have cast off from the capital
    When they import a save from the first version of the game
    Then the game says "That doesn't look like a Lightlag save."
    And nothing has changed

  Scenario: A compatible legacy career is upgraded to the current schema
    Given Noor Haddad, a new captain in galaxy 21
    And they have 12,345 credits and 3 crates of rare isotopes
    And they have cast off from the capital, which saves the game
    When their browser save is replaced with a compatible schema 2 career
    And they load the last save from the menu
    Then they have 12,345 credits and 3 crates of rare isotopes again
    And the browser has a current schema save and the exact original migration backup

  Scenario: A newer career is refused without replacing the current career
    Given Noor Haddad, a new captain in galaxy 21
    And they have cast off from the capital
    When they try to import a career from a newer save schema
    Then the game says "This career was saved by a newer version of Lightlag. Update the game before loading it."
    And nothing has changed
