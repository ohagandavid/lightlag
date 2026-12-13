Feature: Gate damage on the Gate Transit window
  When a worn or failing gate link damages the ship on the way through, the Gate Transit
  window that greets the captain on the far side says so first: the damage is the top item
  under "News on arrival", in red, above any news heard on arrival. The window's header
  gradient turns from its usual lilac-blue to red, so a hurt ship is plain at a glance.
  A clean crossing keeps the usual header and news.

  Scenario: A rough link shakes the hull, and the window leads with it in red
    Given Tomas Reyes, a new captain in galaxy 21
    And he has 3 transit wards
    And he has cast off from the capital
    And he is lined up at the gate to the first neighbouring system
    When the link is worn rough and he jumps through it
    Then the Gate Transit window's first news is the hull damage, in red
    And the window's header gradient is red

  Scenario: A failing link burns out a ward, and the window says the hull is critical
    Given Tomas Reyes, a new captain in galaxy 21
    And he has 3 transit wards
    And he has cast off from the capital
    And he is lined up at the gate to the first neighbouring system
    When the link gives way as he jumps through it
    Then the Gate Transit window's first news says the ward burned out and the hull is critical, in red
    And the window's header gradient is red

  Scenario: A clean crossing keeps the usual window
    Given Tomas Reyes, a new captain in galaxy 21
    And he has 3 transit wards
    And he has cast off from the capital
    And he is lined up at the gate to the first neighbouring system
    When the link is sound and he jumps through it
    Then the Gate Transit window has no damage news
    And the window's header gradient is the usual lilac-blue
