Feature: Strafe engines and flip-and-burn
  Strafe engines are an upgrade: side-facing engines that push a ship sideways without
  turning it. Q and E strafe left and right; with mouse aim on, A and D strafe too, since the
  mouse does the turning. Dock, land, and board move to F.

  Every hull says how big a strafe engine it can carry, as a share of its main drive, and
  whether it has room for a forward-facing engine. A tug or a ramship carries side engines
  nearly as big as its main drive and comes with them fitted; a trader such as the Pelican
  Hauler or the Atlas Freighter carries none, leaning on the angled output of its main drive;
  fighters and stunt craft (Kestrel, Lancer, Corsair) can also fit a forward engine. These are
  not the manoeuvring jets the autopilot and docking clamps use: those stay automatic.

  S no longer brakes by magic. A ship with a forward engine fires it with S and backs off
  along its own nose. A ship without one flips and burns: hold S for a second and the ship
  swings 180 degrees (small ships swing faster), then its main drive fires the other way.
  Let go of S during the swing and the ship stays facing wherever it had got to, its speed
  untouched. Keep holding S and the burn carries on through a standstill, all the way up to top
  speed the other way. Let go after the burn has fired and the thrust stops. W always thrusts
  the way the ship now faces.

  Capital ships have power to spare for engines on all four sides, but each set takes a
  facility bay. On smaller ships they take no bay but draw on the reactor.

  Background:
    Given Rosa Quint, a new captain in galaxy 3
    And she docks at the capital's O'Neill cylinder
    And she has 1,000,000 credits

  Scenario: F docks, E does not
    When she undocks and parks beside the O'Neill cylinder
    And she presses E
    Then she is still in flight
    When she presses F
    Then she is docked at the O'Neill cylinder
    And the controls list shows "[F]" for "Dock, land, or board" and "[Q] [E]" for "Strafe"

  Scenario: Strafing in a Wren Skiff
    When she buys strafe engines at the outfitter
    Then her captain's console shows strafe engines at 35% of her main drive
    And her ship draws more power than before
    When she undocks, comes to rest and holds Q for 2 seconds
    Then she drifts to her left without turning
    When she comes to rest and holds E for 2 seconds
    Then she drifts to her right without turning
    When she turns mouse aim on, comes to rest and holds D for 2 seconds
    Then she drifts to her right without turning

  Scenario: A trader has nowhere to put them
    Given she flies a Pelican Hauler, a trading ship
    Then the outfitter offers no strafe engines for her hull
    When she undocks and holds Q
    Then she is told her hull has no strafe engines
    And she does not move sideways

  Scenario: Engine sizes differ by hull
    Then the shipyards list these strafe and forward engines:
      | hull                  | strafe | forward | fitted   |
      | Wren Skiff            | 35%    | none    | no       |
      | Pelican Hauler        | none   | none    | no       |
      | Kestrel Interceptor   | 50%    | 50%     | no       |
      | Atlas Freighter       | none   | none    | no       |
      | Wake Corsair          | 60%    | 60%     | no       |
      | Halvorsen Bollard Tug | 90%    | 90%     | yes      |
      | Hivewright Rambeak    | 85%    | none    | yes      |
      | Ironside Cruiser      | 50%    | 50%     | no       |
    When she buys a Halvorsen Bollard Tug at the shipyard
    Then she can strafe at once, nearly as hard as she can thrust

  Scenario: Backing off on a forward engine
    Given she flies a Kestrel Interceptor with a forward engine
    When she undocks, comes to rest and holds S for 2 seconds
    Then she moves backwards along her nose without turning, at once

  Scenario: Flip and burn
    Given she flies a Wren Skiff with no forward engine
    When she undocks and thrusts forward to speed 200
    And she holds S
    Then for the first second nothing happens
    Then she swings round to face 180 degrees from where she started
    And her main drive fires and slows her
    When she keeps holding S
    Then she slows to a stop and speeds up the other way, up to her top speed

  Scenario: Small ships flip faster
    When a Wren Skiff and an Atlas Freighter each flip and burn
    Then the Skiff's main drive fires well before the Freighter's

  Scenario: Aborting a flip
    Given she flies a Wren Skiff with no forward engine
    When she undocks and thrusts forward to speed 200
    And she holds S until she is halfway round, then lets go
    Then she stays facing about 90 degrees from where she started
    And her speed and course are unchanged

  Scenario: Letting go after the burn, then thrusting the new way
    Given she flies a Wren Skiff with no forward engine
    When she undocks and thrusts forward to speed 200
    And she holds S until the burn has fired, then lets go at speed 120
    Then her thrust stops and she keeps speed 120
    When she holds W
    Then she slows further, thrusting the way she now faces

  Scenario: Capital ships spend a bay on them
    Given she flies an Ironside Cruiser
    When she buys strafe engines and a forward engine at the outfitter
    Then each takes one of her facility bays
    And her ship draws no more power than before

  Scenario: Engines move to a new hull if it has room
    Given she flies a Wren Skiff with strafe engines
    When she buys a Kestrel Interceptor at the shipyard
    Then her strafe engines came with her
    When she buys a Pelican Hauler at the shipyard
    Then her strafe engines were sold for half their price

  Scenario: No nagging about strafe engines a ship doesn't have
    Given she flies a Pelican Hauler, a trading ship
    When she undocks, turns mouse aim on and taps A once
    And she flies on with mouse aim for 20 seconds, touching nothing
    Then she is never told her hull has no strafe engines
    And she does not drift sideways
    When she holds Q for 10 seconds
    Then she is told once that her hull has no strafe engines

  Scenario: Strafe engines don't fire by themselves with mouse aim
    Given she flies a Wren Skiff with strafe engines
    When she undocks, turns mouse aim on and taps A once
    And she flies on with mouse aim for 20 seconds, touching nothing
    Then she does not drift sideways
