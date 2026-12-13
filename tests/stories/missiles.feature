Feature: Missiles and flak
  Missiles are bought by the crate at outfitters and carried in a magazine. Each one has a
  warhead (conventional, nuclear or antimatter) and is either guided or unguided. X fires a
  salvo, one missile from every launch tube; B picks which kind of missile in the magazine the
  next salvo uses. The tubes fire one after another, not all at once: a quarter of a second
  apart for light missiles, 0.35 seconds for medium and half a second for heavy, so a salvo
  streams out as a line of missiles. The launcher reloads once the last tube has fired.

  The hull decides the launcher. Light hulls fire light missiles, medium hulls light missiles
  from more tubes, large hulls medium missiles, and capital ships heavy missiles from many
  tubes. Bigger missiles hit harder and take more hits to shoot down, but fly slower.

    | size   | damage | hits to shoot down | speed |
    | light  | 35     | 1                  | 620   |
    | medium | 90     | 3                  | 520   |
    | heavy  | 220    | 8                  | 420   |

  Warheads multiply that damage: nuclear by 4, antimatter by 10. Both also burst, hurting
  everything within the blast (nuclear 250 m for a light missile, larger for bigger ones;
  antimatter twice that), the launching ship included, so a warhead only arms 300 m from its
  launcher. Nuclear warheads need a medium launcher or bigger; antimatter only fits a heavy one.

  Unguided missiles fly straight and fast. Guided missiles steer at their target, but their
  thrusters only have fuel for three manoeuvres: once spent, a guided missile flies on in a
  straight line until it burns out. A ship that dodges the third turn has escaped it.

  A missile can be shot down. Any weapon shot that hits an enemy missile damages it, and a
  missile shot down breaks up without detonating. A flak turret is a facility that takes a bay:
  it fires on its own at hostile missiles within 450 m, draws power while it fires, and never
  fires at ships or at friendly missiles. More turrets fire more flak. Patrol ships carry one.

  The Seeker Missiles weapon stays a power-fed launcher, but its shots are now light guided
  missiles too: they can be shot down, and they get three manoeuvres like any other.

  Raiders sometimes carry a light launcher with guided conventional missiles. The Ironside
  Cruiser and the Concord Fleet Carrier have a missile works: in flight, even mid-battle, it
  builds a heavy conventional missile every 20 seconds from 2 refined metals and 1 machinery
  in the hold, until the magazine is full or the materials run out. The Wayfarer Worldship has
  no missile works.

  Background:
    Given Mara Iyer, a new captain in galaxy 3
    And she docks at the capital's O'Neill cylinder
    And she has 5,000,000 credits

  Scenario Outline: Bigger hulls fire more and larger missiles
    When she takes command of a <hull>
    Then her launcher fires <size> missiles from <tubes> tubes with a magazine of <magazine>

    Examples:
      | hull                  | size   | tubes | magazine |
      | Wren Skiff            | light  | 1     | 4        |
      | Pelican Hauler        | light  | 2     | 6        |
      | Atlas Freighter       | medium | 2     | 12       |
      | Ironside Cruiser      | heavy  | 4     | 32       |
      | Concord Fleet Carrier | heavy  | 6     | 48       |
      | Wayfarer Worldship    | heavy  | 8     | 80       |

  Scenario: Warheads need a big enough launcher
    When she visits the outfitter in her Wren Skiff
    Then the outfitter sells conventional missiles, guided and unguided
    But not nuclear or antimatter missiles, saying her launcher is too small
    When she buys an Atlas Freighter and visits the outfitter
    Then the outfitter sells conventional and nuclear missiles but not antimatter
    When she buys an Ironside Cruiser and visits the outfitter
    Then the outfitter sells all three warheads

  Scenario: Firing a salvo and choosing the missile
    Given she flies an Atlas Freighter with 4 unguided conventional and 2 guided nuclear missiles
    And she has cast off
    When she presses X
    Then 2 unguided conventional missiles fly straight out along her nose, the second 0.35 seconds after the first
    And her magazine holds 2 unguided conventional and 2 guided nuclear missiles
    When she presses B and then X
    Then 2 guided nuclear missiles are in flight

  Scenario: A guided missile gives up after three manoeuvres
    Given a raider fires a guided conventional missile at her from 900 m away
    When she dodges sideways three times as it closes
    Then the missile has spent all three manoeuvres
    And it flies on in a straight line and burns out without hitting her

  Scenario: Shooting down a missile with her guns
    Given she flies a Kestrel Interceptor with Pulse Lasers
    And a raider fires a guided conventional missile at her from 900 m away
    When she turns to face it and fires
    Then the missile is shot down without detonating
    And her hull and shields are untouched

  Scenario: A heavy missile takes several hits
    Given a heavy conventional missile is flying at her
    When one pulse laser shot hits it
    Then it is still flying
    When seven more hit it
    Then it is shot down

  Scenario: A flak turret defends the ship on its own
    Given she flies a Pelican Hauler with a flak turret fitted
    And a raider fires a salvo of 3 guided conventional missiles at her from 900 m away
    When she flies on without firing
    Then the flak turret shoots down all 3 missiles before they reach her
    And the turret drew power while it fired
    And it never fired at the raider

  Scenario: Two flak turrets stop more than one
    Given she flies an Atlas Freighter with 2 flak turrets fitted
    And 6 guided conventional missiles are fired at her at once from 900 m away
    Then the turrets shoot down more of them than one turret alone

  Scenario: A nuclear warhead bursts and arms only at a safe distance
    Given she flies an Atlas Freighter with guided nuclear missiles
    And three raiders fly in a tight group 800 m ahead of her
    When she fires a nuclear missile at the middle raider
    Then the blast hurts all three raiders
    When a raider closes to 200 m and she fires another
    Then the missile does not arm and her ship is unharmed

  Scenario: Antimatter makes the biggest blast
    Given she flies an Ironside Cruiser
    Then an antimatter missile's blast reaches twice as far as a nuclear one's
    And does ten times a conventional missile's damage

  Scenario: An Ironside Cruiser builds missiles mid-battle
    Given she flies an Ironside Cruiser with an empty magazine
    And her hold carries 10 refined metals and 3 machinery
    And she has cast off with a raider attacking
    When 60 seconds pass in flight
    Then her missile works has built 3 heavy conventional missiles
    And her hold has 4 refined metals and no machinery left
    When 20 more seconds pass
    Then no more missiles have been built, for lack of machinery

  Scenario: A worldship has no missile works
    Given she flies a Wayfarer Worldship with an empty magazine
    And her hold carries 10 refined metals and 3 machinery
    When 60 seconds pass in flight
    Then her magazine is still empty

  Scenario: Cheats for missile combat
    When she enters the cheat code "missiles nuclear guided 6" in an Atlas Freighter
    Then her magazine holds 6 guided nuclear missiles
    When she casts off and enters the cheat code "salvo 4 conventional"
    Then the raider fires 4 guided conventional missiles at her from 900 m away, a quarter of a second apart
