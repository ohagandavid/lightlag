Feature: Shared gates
  Every gate is one end of a single link: it is paired with exactly one other gate, in one
  system, and a ship that enters it always comes out of that one gate. Nobody chooses a
  destination at a gate. Where stars crowd together, in heavy clusters and the dense core,
  neighbouring stars are bound into multiple-star systems that share their gates: all the
  stars of a group lie in one big map, some 30 to 40 AU apart, and a ship crawls from one star to
  the next below lightspeed, on its own engines. Each of the group's gates stands beside
  the star that faces its far gate. Life crowds toward the gates: the stars that hug a gate
  are busy towns, and the far stars of a group, a long crawl from any gate, are quiet
  countryside. Out in the thin regions each system still has its own
  small gate for each neighbour, as before.

  Scenario: Every gate is paired with exactly one other gate
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    When the navigator surveys every gate within six jumps of the capital
    Then every gate leads to exactly one far gate
    And that far gate leads back to it
    And the two gates are the same size

  Scenario: Pressing J at any gate jumps straight through, with no choice to make
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    And he has plenty of food
    And he has cast off from a system in a multiple-star group
    And he is lined up at one of its gates, with no route plotted
    When he presses J and the crossing ends
    Then he has come out of the gate's one far gate, in the far gate's system

  Scenario: The stars of a group share one big map
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    And he is in a system in a multiple-star group
    Then the other stars of the group show on his map and minimap, tens of AU away
    And each of the group's gates stands beside only one of its stars

  Scenario: Crawling from one star to the next below lightspeed
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    And he has plenty of food
    And he is in a system in a multiple-star group
    When he plots a route to a neighbouring star of the group
    Then the route crosses no gate
    When he follows it on autopilot
    Then while he is out between the stars the minimap shows the whole group, both suns and his ship crossing between them
    And he flies there on his own engines, taking several days
    And he arrives among that star's planets and stations, with no gate crossed
    And the autopilot brings him in to the star's main port, not out to the edge of the system

  Scenario: Life crowds toward the gates, like town and country
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    When the navigator compares the stars of every multiple-star group within eight jumps
    Then the stars hugging a gate are the towns: more people and more stations, docks and works
    And the stars with no gate of their own are the countryside: fewer people, fewer settlements, more of them empty
    But now and then a far star is busy anyway

  Scenario: Thin regions keep one small gate per neighbour
    Given Tomas Reyes, a new captain in galaxy 21
    And he has cast off from the capital
    Then each gate in the system is a standard gate serving only this system
    And it leads to one neighbouring system

  Scenario: A gate a captain sets down links only its own system
    Given Tomas Reyes began in a spiral galaxy of 100 thousand stars from seed 3
    And he flies a Concord Fleet Carrier carrying a small gate
    And he is in a system in a multiple-star group
    When he sets the gate down
    Then the new gate serves only this system
    And it is paired with exactly one gate
