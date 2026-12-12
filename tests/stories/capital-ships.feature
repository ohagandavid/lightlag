Feature: Capital ships
  Gates come in three sizes. Small gates, the standard single rings, take light, medium
  and large hulls but no capital ship. Medium gates, the heavy clusters of crowded
  systems, take capital ships too, though a worldship only just scrapes through. Large
  gates, the great gates of the galactic core and the dense nebulae, take anything. Small
  gates can be carried and set down whole, and medium gates in two halves, but large gates
  are too big to move: they are built where they stand.

  Every capital ship has a hyperdrive. It crosses open space at hyperlight, the speed of
  the faster-than-light news signal, which is slower than a gate but goes anywhere. Capital
  ships come in three size classes, each heavier, better armed, with bigger hangars and
  more of a town on board than the last. The two largest can carry gates.

  Far out in the dark between the stars, with no sun anywhere near it, hangs a giant
  O'Neill cylinder. Ten small gates already serve it, too small for any capital ship, and
  half of a medium gate hangs beside it, waiting for its other half.

  Background:
    Given Teodora Vance, a new captain in galaxy 21
    And she carries plenty of food
    And she has cast off from the capital

  Scenario: Three classes of capital ship
    When she looks over the capital ships at the capital's shipyard
    Then they are listed as cruiser, fleet carrier and worldship class
    And each class is heavier, carries more cargo, mounts more weapons and has a bigger power plant than the class below it
    And each has a hyperdrive, a hangar, an ore refinery and a factory
    And the cruiser's hangar takes light craft, the fleet carrier's light and medium, and the worldship's any size
    And the fleet carrier and the worldship have farms, and only the worldship has a city
    And the fleet carrier can carry one small gate, and the worldship two small gates or half of a medium gate
    And the cruiser carries no gates, and no ship can carry a large gate

  Scenario: Life aboard a capital ship
    Given she flies a Concord Fleet Carrier with 40 raw ore and 20 refined metals in the hold
    When ten days pass
    Then the refinery has turned raw ore into refined metals
    And the factory has turned refined metals into machinery
    And the farms have grown food for the crew

  Scenario: The hangar launches escorts in a fight
    Given she flies a Concord Fleet Carrier
    When three raiders close in and open fire
    Then her hangar launches escort craft that fly with her
    And the escorts fire on the raiders

  Scenario: Too big for a small gate
    Given she flies a Concord Fleet Carrier
    When she flies up to a small gate and presses J
    Then the gate lists its destinations
    When she picks one
    Then she does not enter the gate, because her ship is too big for it
    And the destination is set as her hyperdrive target

  Scenario: Medium and large gates take a capital ship
    Given she flies a Concord Fleet Carrier
    And she is beside a medium gate
    When she presses J and picks a destination
    Then she crosses through the gate like any other ship
    When she flies up to a great gate, presses J and picks a destination
    Then she crosses through that gate too

  Scenario: Jumping by hyperdrive
    Given she flies a Concord Fleet Carrier
    When she opens the gate map, picks a system 10 light-years away and presses J
    And she closes the map and presses J again
    Then her hyperdrive spools up for 2 seconds
    And while it does, her shields are cut and she cannot steer
    And her ship turns to face the jump, even with raiders firing on her
    When the jump completes
    Then she arrives in that system
    And the jump took more days than a gate link of the same length would
    And it took as long as a hyperlight message needs to cross the same distance

  Scenario: Small ships have no hyperdrive
    When she opens the gate map, picks a system and presses J
    And she closes the map and presses J again
    Then the game tells her that only capital ships have a hyperdrive

  Scenario: The cylinder in the dark
    When the giant O'Neill cylinder is found on the gate map
    Then it lies more than ten light-years from the nearest star system
    And it has no star
    And it is served by ten small gates
    And half of a medium gate hangs beside it, unfinished and dark
    And its people welcome ships at its docks

  Scenario: A worldship brings the cylinder its missing half-gate
    Given she flies a Wayfarer Worldship
    When she buys the second half of a medium gate at the capital's shipyard
    Then the half-gate fills her gate cradle, tied to the capital
    And she has no room for any other gate
    When she targets the giant O'Neill cylinder on the gate map and jumps there by hyperdrive
    Then she arrives at the cylinder after the hyperlight days have passed
    When she joins her half-gate to the half that hangs beside the cylinder
    Then the cylinder has eleven gates, and the new one is a medium gate to the capital
    And the cylinder's people pay her for the new link and hold a festival
    When she jumps through the new medium gate
    Then her worldship only just scrapes through
    And she is back at the capital, far sooner than the hyperdrive took to get there
    And the capital is celebrating the new link too

  Scenario: Cheats to try a capital ship at once
    When she enters the cheat codes "hull worldship" and "gate half"
    Then she flies a Wayfarer Worldship with half of a medium gate aboard, tied to the capital
    When she enters the cheat code "goto cylinder"
    Then she is beside the giant O'Neill cylinder
    And no days have passed
