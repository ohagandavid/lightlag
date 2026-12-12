Feature: Gates
  Gates are dark rings a couple of AU out from every gravity well, and crossing one
  takes days. Links nobody maintains wear out, and a failing link can tear a ship
  apart unless a transit ward holds it together.

  Scenario: The navigator plots the fastest route, and the ship follows it
    Given Tomas Reyes, a new captain in galaxy 21
    And he has 99 transit wards and 500 crates of food staples
    And he has cast off from the capital
    When he opens the map and plots a route to a system five jumps away
    Then the route takes at least as many jumps as the gates require
    And it is no more than six days slower than the fastest possible
    When he follows the route gate by gate
    Then he arrives after exactly the days the route promised

  Scenario: A dead link stays dark, a failing one warns, and a ward saves the ship
    Given Tomas Reyes, a new captain in galaxy 21
    And he has cast off from the capital
    And he is lined up at the gate to the first neighbouring system
    When the link has collapsed and he presses J
    Then nothing happens: the ring is dark
    When the link is failing, he has no transit wards, and he presses J
    Then he is only warned
    When he presses J again and the link gives way
    Then his ship is lost in the throat of the gate
    When he tries again with one transit ward and the link gives way again
    Then he arrives with the ward burned out and his hull badly damaged

  Scenario: A gate that serves several systems asks where to go
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    And he has cast off from the capital
    And he is lined up at a gate that serves several systems, with no route plotted
    When he presses J
    Then the gate asks him to pick a destination

  Scenario: High-tech dealers sell transit wards
    Given Tomas Reyes, a new captain in galaxy 21
    And he is docked at a friendly high-tech station with 50,000 credits
    When he buys two transit wards at the services desk
    Then he has 2 transit wards and has paid 13,000 credits

  Scenario: The gravitic assist marks gates that would otherwise be hard to find
    Given Tomas Reyes, a new captain in galaxy 21
    And he has cast off from the capital
    Then the gravitic assist is on
    And every gate in the system lies at least 2 AU from the star
    When he presses G
    Then the gravitic assist is off and the screen still draws
