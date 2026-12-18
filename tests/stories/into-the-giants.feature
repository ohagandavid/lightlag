Feature: Into the giants
  A gas giant or an ice giant has no surface. Until now a ship could do nothing at one that
  nobody lives on: F did nothing there at all. Now any ship can take station above the cloud
  tops with F, and is told what it is looking at. No landing party ever goes down, whatever
  the crew's environment tolerance, because there is nothing to land on. Drones can: a
  capital ship with a Drone factory sends its drones diving into the clouds, flown from
  aboard, for half a day.

  The drones bring back rare isotopes and water ice from a gas giant, and water ice and rare
  isotopes from an ice giant: 6 to 11 crates of each, as far as the hold has room, with the
  usual chance of a xeno-artifact, found adrift in the clouds. The first dive surveys the
  giant, for 450 credits of data. Giants are the most dangerous places there are (hazard 5,
  Lethal), and the odds are those of any expedition at that hazard: for a cruiser as built,
  one dive in two costs a drone. The factory builds a replacement the next day, and no crew
  member is ever hurt. As on any world, the same giant gives nothing more for 20 days.

  Where pre-spaceflight natives live in a giant's clouds, non-interference holds and the
  drones stay aboard. A giant with a cloud-reef is a port, as before, and a moon is still
  landed on, not its giant.

  Background:
    Given Dagny Holm, a new captain in galaxy 21
    And she carries plenty of food
    And she has cast off from the capital

  Scenario: Any ship can take station over a giant, but a ship with no drones can only look
    Given a gas giant with nobody living there lies within eight jumps
    When Dagny flies to the giant
    Then the prompt under her ship offers to orbit the giant with F
    When she takes station over the giant
    Then her ship holds station above the cloud tops
    And she is told there is no surface to land on, and that only a capital ship's drones can go down
    And she cannot send a landing party
    And she is offered no drones to send
    And the way out reads "Break orbit", where a world with ground reads "Lift off"

  Scenario: No suit is good enough for a world with no ground
    Given Dagny flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And her environment tolerance is 5, a match for the giant's hazard
    And a gas giant with nobody living there lies within eight jumps
    When she takes station over the giant
    Then she cannot send a landing party
    And she is told there is no surface to land on, and that only a capital ship's drones can go down

  Scenario Outline: Drones dive into <a giant>
    Given she flies an Ironside Cruiser with a Drone factory
    And <a giant> with nobody living there lies within eight jumps
    When she takes station over the giant
    Then she can send the drones down
    When she sends the drones down
    Then the drones bring back <first> and then <second>, 6 to 11 crates of each
    And no crew member is hurt and morale holds
    And half a day has passed
    And the giant counts as surveyed, for 450 credits of data

    Examples:
      | a giant      | first         | second        |
      | a gas giant  | rare isotopes | water ice     |
      | an ice giant | water ice     | rare isotopes |

  Scenario: A dive can cost a drone, never a crew member
    Given she flies an Ironside Cruiser with a Drone factory
    And a gas giant with nobody living there lies within eight jumps
    When she takes station over the giant
    And she sends the drones down and the dice fall just under one in two
    Then one of her four drones is lost in the depths
    And no crew member is hurt and morale holds
    When she breaks orbit and a day passes
    Then the drone factory has built a replacement

  Scenario: The clouds give nothing more for 20 days
    Given she flies an Ironside Cruiser with a Drone factory
    And a gas giant with nobody living there lies within eight jumps
    When she takes station over the giant
    And she sends the drones down
    And she breaks orbit and takes station over the giant again
    Then she is told her drones picked these clouds over recently
    And she is offered no drones to send
    When she breaks orbit, 21 days pass, and she takes station over the giant again
    Then she can send the drones down
    When she sends the drones down and the dice fall just over one in two
    Then all four of her drones come back

  Scenario: Natives in a giant's clouds are left alone
    Given she flies an Ironside Cruiser with a Drone factory
    And a giant with pre-spaceflight natives in its clouds lies within twelve jumps
    When she takes station over the giant
    Then she is told that non-interference holds here, and that drones would be seen
    And she is offered no drones to send

  Scenario: A giant with a cloud-reef is still a port
    Given a giant with a settlement in its clouds lies within eight jumps
    When Dagny flies there and docks
    Then she is docked at the settlement, not holding station over the giant

  Scenario: A giant's moon is still landed on
    Given a gas giant with nobody living there lies within eight jumps
    When Dagny flies to a moon of the giant and presses F
    Then she has landed on the moon, not taken station over the giant

  Scenario: The outfitter says where drones can go
    Given she flies an Ironside Cruiser
    When she docks at an outfitter
    Then the Drone factory is described as building drones that dive into gas giants and ice giants
