Feature: Capital ships
  Capital ships are too big for most gates. Only the great gates of the galactic core and
  the dense nebulae can swallow their bulk. Instead, every capital ship has a hyperdrive. It
  crosses open space at hyperlight, the speed of the faster-than-light news signal, which is
  slower than a gate but goes anywhere. Capital ships come in three size classes, each
  heavier, better armed, with bigger hangars and more of a town on board than the last.
  The two largest can carry a gate ring and open a new link wherever they set it down.

  Far out in the dark between the stars, with no sun anywhere near it, hangs a giant
  O'Neill cylinder. Ten gates already serve it, but none is big enough for a capital ship.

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
    And the fleet carrier can carry one gate ring and the worldship two, but the cruiser none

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

  Scenario: Too big for an ordinary gate
    Given she flies a Concord Fleet Carrier
    When she flies up to a gate that is not a great gate and presses J
    Then the gate lists its destinations
    When she picks one
    Then she does not enter the gate, because her ship is too big for it
    And the destination is set as her hyperdrive target

  Scenario: A great gate takes a capital ship
    Given she flies a Concord Fleet Carrier
    And she is beside a great gate
    When she presses J and picks a destination
    Then she crosses through the gate like any other ship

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
    And it is served by ten gates, none of them a great gate
    And its people welcome ships at its docks

  Scenario: Delivering a gate to the cylinder
    Given she flies a Concord Fleet Carrier
    When she buys a gate ring at the capital's shipyard
    Then the gate ring is aboard, tied to the capital
    When she targets the giant O'Neill cylinder on the gate map and jumps there by hyperdrive
    Then she arrives at the cylinder after the hyperlight days have passed
    When she sets the gate ring down clear of the cylinder's other gates
    Then the cylinder has eleven gates, and the new one is a great gate to the capital
    And the cylinder's people pay her for the new link
    When she jumps through the new great gate
    Then she is back at the capital, sooner than the hyperdrive took to get there

  Scenario: Cheats to try a capital ship at once
    When she enters the cheat codes "hull worldship" and "gatering"
    Then she flies a Wayfarer Worldship with a gate ring aboard
    When she enters the cheat code "goto cylinder"
    Then she is beside the giant O'Neill cylinder
    And no days have passed
