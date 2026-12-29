Feature: A pilot at the helm
  The ship's own autopilot flies on its manoeuvring jets, pushing the ship whichever way its
  sums point. In open space that passes. In the gravity well of a black hole or a neutron star
  it does not: the nose swings away from the course to fight the pull, and the drive flickers
  on and off many times a second. Hire a pilot (the Pilot of any cantina, 650 cr and 15 cr a
  day, as before) and an engaged autopilot is the pilot's hands on the helm instead.

  A pilot flies in straight burns. The ship turns onto its course first, and the main drive
  pushes only along the nose: one burn out, a coast with the drive dark, a flip, and one burn
  to brake, so the drive is lit twice on a run where the computer lights it dozens of times.
  On a run of more than 2,500 m the pilot lights the afterburner on the way out, if at least
  half the reactor's power is in hand, and lets go when a quarter is left or the afterburner's
  top speed is reached. The speed it built is kept through the coast, so a pilot's ship arrives
  sooner. In a gravity well the pilot leans the nose into the pull just far enough to hold the
  line, keeps the drive lit instead of coasting, and gives the no-go ring a berth of twice its
  radius where there is room (the computer skims it at 1.3 times). The pilot minds Vashti
  manners as the computer does, and slows to 150 m/s before coming within 700 m of a peaceful
  Vashti ship.

  A pilot also keeps the autopilot through a gate. When the autopilot has brought the ship to
  a gate and the captain gives the order to jump (J, as ever: a crossing costs days, wages,
  and rations, and a worn link can cost the ship, so the order stays the captain's), the
  autopilot is engaged again as the ship comes out, making for the next gate of the route. It
  stays off if the captain flew to the gate by hand, and at the end of the route. Without a
  pilot every jump switches it off, as before. Whoever is flying, a touch of the helm, a
  hostile ship within 1,100 m, or a hit from another ship gives the ship back to the captain.
  The HUD names the pilot at the helm, and the cheat code "crew pilot" signs one on.

  Without a pilot nothing changes: the computer flies as it always has.

  The rules this story adds are listed in its last scenario. Each has a unit test titled with
  the rule, in tests/unit/rules-pilot.test.js, which plays it with only the folders up to
  js/flight loaded and no page.

  Background:
    Given Anneke Voss, a new captain in galaxy 21
    And she carries plenty of food

  Scenario: The cantina says what a pilot does at the helm
    Given a pilot is looking for a berth in the capital's cantina
    Then the cantina describes the Pilot as "+8% thrust and turning; flies the autopilot in straight burns, and keeps it through gates"
    When Anneke signs the pilot on
    Then her crew includes a Pilot drawing 15 credits a day

  Scenario: A pilot flies a run in straight burns
    Given a pilot, Tamsin Okoro, has signed on
    And Anneke has cast off from the capital
    When she sets course for the port farthest from her and engages the autopilot
    Then she is told that Tamsin Okoro has the helm
    And the ship turned onto its course before the drive was lit
    And the afterburner was lit once, on the way out, and let go with a quarter of the reactor's power left
    And the ship coasted with its drive dark, faster than its engines alone can push it
    And it flipped and braked in one burn
    And the drive was lit twice and no more
    And she arrives at the port, ready to dock

  Scenario: Without a pilot the computer flies the same run on its jets
    Given Anneke has cast off from the capital
    When she sets course for the port farthest from her and engages the autopilot
    Then the drive was lit dozens of times
    And the afterburner was never lit
    And she arrives at the port, ready to dock

  Scenario: A pilot rounds a black hole in long, steady burns
    Given a pilot, Tamsin Okoro, has signed on
    And Anneke has cast off from the capital
    When she enters the cheat code "goto blackhole"
    And she sets course for the gate on the far side of the black hole and engages the autopilot
    Then the ship kept twice the no-go ring's radius from the black hole
    And for nine tenths of the crossing its nose was within 20 degrees of its line of flight, ahead or astern
    And the drive was lit no more than 12 times
    And she arrives at the far gate

  Scenario: The computer makes the same crossing nose-out, with its drive flickering
    Given Anneke has cast off from the capital
    When she enters the cheat code "goto blackhole"
    And she sets course for the gate on the far side of the black hole and engages the autopilot
    Then the ship skimmed the no-go ring at about 1.3 times its radius
    And for most of the crossing its nose was more than 20 degrees off its line of flight
    And the drive was lit hundreds of times
    And she arrives at the far gate

  Scenario: A pilot keeps the autopilot through a gate
    Given a pilot, Tamsin Okoro, has signed on
    And Anneke has cast off from the capital
    And she has plotted a route to a system two jumps away
    When she engages the autopilot and it brings her to the first gate of her route
    And she presses J and comes out of the gate
    Then the autopilot is engaged again, making for the next gate of her route
    And she is told that Tamsin Okoro has the helm
    When the autopilot brings her to that gate, and she presses J and comes out of the gate
    Then the autopilot is off, because her route ends there

  Scenario: Without a pilot every jump switches the autopilot off
    Given Anneke has cast off from the capital
    And she has plotted a route to a system two jumps away
    When she engages the autopilot and it brings her to the first gate of her route
    And she presses J and comes out of the gate
    Then the autopilot is off, and the next gate of her route is still her destination

  Scenario: A captain who flies to the gate herself keeps the helm on the far side
    Given a pilot, Tamsin Okoro, has signed on
    And Anneke has cast off from the capital
    And she has plotted a route to a system two jumps away
    When she flies to the first gate of her route by hand
    And she presses J and comes out of the gate
    Then the autopilot is off, and the next gate of her route is still her destination

  Scenario: A touch of the helm takes the ship back from the pilot
    Given a pilot, Tamsin Okoro, has signed on
    And Anneke has cast off from the capital
    When she sets course for the port farthest from her and engages the autopilot for two seconds
    Then the HUD reads "AUTOPILOT: Tamsin Okoro"
    When she holds W for a moment
    Then the autopilot is off
    And the HUD no longer names a pilot

  Scenario: The rules of a pilot's helm, each with a test named for it
    When the unit tests in tests/unit/rules-pilot.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | Engaging the autopilot needs a destination, and with a pilot aboard it says who has the helm |
      | With a pilot aboard the autopilot pushes the ship along its nose and no other way, and lights the drive only once the nose is within 0.15 radians of its burn |
      | A pilot's run through open space is one burn out, a coast, a flip, and one burn to brake: the drive is lit twice |
      | A pilot lights the afterburner once on a run of more than 2,500 m, on the way out, with at least half the reactor's power in hand, and lets go with a quarter left or at the afterburner's top speed |
      | A pilot flips once the room left is what the ship needs to turn about and stop at 85% of its thrust, and arrives within 20 m of its stopping place at under 30 m/s |
      | In a gravity well a pilot leans the nose into the pull by just enough to hold the line, and keeps the drive lit instead of coasting |
      | A pilot keeps twice the no-go ring's radius from a black hole or a neutron star where there is room, and the computer 1.3 times |
      | A pilot slows to 150 m/s before coming within 700 m of a peaceful Vashti ship |
      | Without a pilot the autopilot flies on its manoeuvring jets as before, pushing the ship whichever way its sums point |
      | An autopilot that brought the ship to a gate under a pilot is engaged again on the far side, for the next gate of the route |
      | After a gate the autopilot stays off when the captain flew to the gate by hand, when no pilot is aboard, and when the route ends there |
      | The captain's hand on the helm or a hostile ship within 1,100 m switches a pilot's autopilot off, as it does the computer's |

  Scenario: A wrong number fails the test named for its rule, and only that one
    Given a copy of the game's rules in which the share of the reactor's power a pilot keeps in hand is 0.4 instead of 0.25
    When the unit tests in tests/unit/rules-pilot.test.js are run on the copy
    Then exactly one test fails: the one for the rule that begins "A pilot lights the afterburner once"
