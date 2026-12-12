Feature: Jumping under fire
  A capital ship can always run, but never cleanly. For the 2 seconds its hyperdrive
  spools up, its shields drop, the helm locks out, and the ship swings round to face the
  jump, whatever is shooting at it. If the way out lies behind her, the captain has to
  turn about and take the raiders' fire on the nose before she can leave.

  Background:
    Given Ottoline Rask, a new captain in galaxy 21
    And she carries plenty of food
    And she has cast off from the capital
    And she flies a Concord Fleet Carrier

  Scenario: An about-face under fire
    Given her hyperdrive is set on a system that lies directly behind her
    And three raiders sit between her and the jump, firing on her
    When she presses J
    Then for 2 seconds her ship turns about to face the jump, through the raiders' fire
    And her shields are cut while it turns, so her hull takes damage
    And neither thrust nor turning keys change her course
    When the 2 seconds are up
    Then she jumps out and leaves the raiders behind
    And no raider follows her

  Scenario: Running straight ahead costs less than turning about
    Given two captains in identical Concord Fleet Carriers under the same raiders' fire
    And one has her jump dead ahead and the other directly behind
    When both press J at the same moment
    Then both jump out after 2 seconds
    And the one who had to turn about has taken more hull damage

  Scenario: Her escorts cover the jump, then are left behind if still out
    Given three raiders are firing on her
    And her hangar has launched its escorts
    When she presses J with her hyperdrive set on a system
    Then her escorts close in around her while she spools up
    And escorts that reach her in time are back aboard when she jumps
    And any escort still out when she jumps is lost, and her hangar is short of it

  Scenario: Destroyed before the jump
    Given her hull is nearly gone and three raiders are firing on her
    When she presses J with her hyperdrive set on a system behind her
    And the raiders destroy her before the 2 seconds are up
    Then she does not jump, and her career ends where she fell

  Scenario: No turning back once the spool begins
    Given her hyperdrive is set on a system
    When she presses J
    And she presses J again, then Escape, during the spool-up
    Then the spool-up carries on and she jumps after 2 seconds
