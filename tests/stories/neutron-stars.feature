Feature: Neutron stars
  Very few neutron stars lie on the gate network, and every one is the cinder of a sun that
  went supernova. The blast wrecked the old gates, and the few rebuilt since were set down
  wherever was handy, so a neutron star system nearly always has only one or two gates. Its
  worlds are scorched and barren and mostly abandoned, unless someone has resettled there,
  braving the harsh radiation for some peace and quiet. Keep away from the star itself: its
  gravity well is very deep, though smaller than a black hole's (the gravitic-assist HUD rings a
  no-go zone of about 1.3 AU for a Wren Skiff), and touching the neutronium releases so much
  energy that the ship is destroyed outright.

  Background:
    Given Arjun Mehta, a new captain in galaxy 21
    And he carries plenty of food
    And he has cast off from the capital

  Scenario: Neutron stars are rare, gate-poor and quiet
    When the navigator surveys every system within sixteen jumps of the capital
    Then at least one of them is a neutron star, and they are fewer than one in fifty systems
    And nearly every neutron star system has only one or two gates
    And their worlds are barren, and most of the systems are abandoned
    But now and then one has been resettled by people seeking peace and quiet

  Scenario: Straight to a neutron star
    When he enters the cheat code "goto neutron-star"
    Then he is in the nearest neutron star system, beside one of its gates
    And no days have passed
    And the system's description tells of the supernova that made it

  Scenario: The no-go ring is smaller than a black hole's
    When he enters the cheat code "goto neutron-star"
    Then the gravitic-assist HUD rings the neutron star with a no-go zone reaching about 1.3 AU out from its centre
    And that ring is smaller than the black hole's ring for the same ship

  Scenario: Touching the neutronium destroys the ship
    When he enters the cheat code "goto neutron-star"
    And he is placed at rest just inside the deep well
    And he does nothing for a few seconds
    Then he strikes the neutron star in a blinding flash and his ship is lost
    And invincibility would not have saved him

  Scenario: Quest: inspect a derelict adrift near a neutron star
    Given a neutron star with a derelict adrift near it lies within sixteen jumps
    And a job board near it offers a contract to inspect that derelict
    When he takes the job and travels there gate by gate
    Then the derelict drifts close to the star but outside his no-go ring
    When he flies within scanning range of the derelict and scans it
    Then the contract is fulfilled and he is paid
    And the derelict's log tells what became of its crew
