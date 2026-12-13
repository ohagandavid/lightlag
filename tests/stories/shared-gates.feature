Feature: Shared gates
  Every gate is one end of a single link: it is paired with exactly one other gate, and
  never opens onto several far gates. Where stars crowd together, in heavy clusters and
  the dense core, neighbouring systems a few light-years apart share their gates
  instead: one gate stands in the space of every system it serves, and a ship coming
  through it can come out at any of them. Out in the thin regions each system still has
  its own small gate for each neighbour, as before.

  Scenario: Every gate is paired with exactly one other gate
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    When the navigator surveys every gate within six jumps of the capital
    Then every gate leads to exactly one far gate
    And that far gate leads back to it
    And the two gates are the same size

  Scenario: Crowded neighbours share their gates
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    When he looks at a crowded region on the gate map
    Then some gates serve two or more systems
    And a shared gate stands in every system it serves, under the same name
    And none of the systems it serves has a second gate to the same far gate

  Scenario: Coming through a shared gate, the captain picks which system to arrive at
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    And he has cast off from a system whose gate leads to a shared gate
    And he is lined up at that gate, with no route plotted
    When he presses J
    Then the gate names its one far gate
    And asks him to pick one of the systems that far gate serves
    When he picks one of them and the crossing ends
    Then he has arrived in the system he picked

  Scenario: Systems that share a gate cross to each other through it
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    And he is in a system that shares its gates with a neighbour
    When he plots a route to that neighbour
    Then the route is a single crossing through the shared gate, of a day or two

  Scenario: Thin regions keep one small gate per neighbour
    Given Tomas Reyes, a new captain in galaxy 21
    And he has cast off from the capital
    Then each gate in the system is a standard gate serving only this system
    And it leads to one neighbouring system

  Scenario: A gate a captain sets down serves only its own system
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    And he flies a Concord Fleet Carrier carrying a small gate
    And he is in a system that shares its gates with a neighbour
    When he sets the gate down
    Then the new gate serves only this system
    And it is paired with exactly one gate
