Feature: Mouths to feed
  A crew eats from the hold and draws wages every day, and its morale follows how
  well it is treated. A hungry or unpaid crew loses heart.

  Scenario: The crew eat, get paid and cheer up, until the food runs out
    Given Ilse Varga, a new captain in galaxy 21
    And she has 4 deckhands, 3 crates of food staples, 1,000 credits and a crew morale of 50
    When a day passes
    Then the crew have eaten 1 crate of food staples
    And she has paid 20 credits in wages
    And morale has risen
    When the food runs out and another day passes
    Then morale has fallen
