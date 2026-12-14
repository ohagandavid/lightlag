Feature: Black holes
  A few black holes lie on the gate network, the collapsed hearts of giant stars. Their
  sectors are mostly abandoned, but now and then an academy keeps a research station in a
  wide orbit around one. Nothing can cross a black hole the way a ship can skim over a sun:
  its gravity well is so deep that inside two AU not even the fastest ship with its
  afterburner lit can climb out, and inside the event horizon nothing comes back at all. The
  gravitic-assist HUD (G) rings the no-go zone for the ship you fly: the distance at which
  your own engines, without the afterburner, can no longer hold you against the pull (about
  3.7 AU for a Wren Skiff, 5.3 AU for an Atlas Freighter). Just inside that ring the
  afterburner can still drag you out, but its power lasts only a second or two, so a little
  deeper in, nothing can.

  Background:
    Given Ines Carvalho, a new captain in galaxy 21
    And she carries plenty of food
    And she has cast off from the capital

  Scenario: A few black holes lie on the gate network
    When the navigator surveys every system within sixteen jumps of the capital
    Then at least one of them is a black hole
    And black holes are far rarer than white dwarfs or neutron stars
    And most black-hole systems are abandoned, with nobody living there

  Scenario: Straight to a black hole
    When she enters the cheat code "goto blackhole"
    Then she is in the nearest black-hole system, beside one of its gates
    And no days have passed
    And her log says she cheated

  Scenario: The gravitic-assist HUD rings the no-go zone for her ship
    When she enters the cheat code "goto blackhole"
    Then the gravitic-assist HUD rings the black hole with a no-go zone reaching about 3.7 AU out from its centre
    When she enters the cheat code "hull atlas"
    Then the no-go ring widens to about 5.3 AU, because a freighter's engines are weaker
    When she presses G to turn the gravitic assist off
    Then the no-go ring is gone from her screen

  Scenario: Outside the ring her own engines carry her clear
    When she enters the cheat code "goto blackhole"
    And she is placed at rest just outside the no-go ring
    And she thrusts directly away from the black hole for ten seconds
    Then she has climbed farther from it

  Scenario: Just inside the ring only the afterburner can drag her out
    When she enters the cheat code "goto blackhole"
    And she is placed at rest a little inside the no-go ring
    And she thrusts directly away from the black hole for two seconds
    Then she has been dragged closer, her engines losing to the pull
    When she is placed at rest a little inside the no-go ring again
    And she thrusts directly away from the black hole with her afterburner lit
    Then she climbs out past the no-go ring

  Scenario: Nothing climbs out of the deep well
    When she enters the cheat codes "hull kestrel" and "goto blackhole"
    And she is placed at rest just inside the deep well
    And she thrusts directly away from the black hole with her afterburner lit
    Then she falls through the event horizon and her ship is lost

  Scenario: The autopilot steers around the black hole
    When she enters the cheat code "goto blackhole"
    And she plots a course to the gate on the far side of the black hole and engages the autopilot
    Then the autopilot swings wide of the no-go ring and never crosses it
    And she arrives at the far gate

  Scenario: Quest: deliver a researcher to the black hole research station
    Given a black hole with a research station in orbit lies within sixteen jumps
    And a job board near it offers to carry a researcher to that station
    When she takes the job and travels there gate by gate
    And her autopilot brings her to the station without crossing the no-go ring
    And she docks at the research station
    Then the researcher goes aboard the station, and she is paid
    And the station's people think better of her
