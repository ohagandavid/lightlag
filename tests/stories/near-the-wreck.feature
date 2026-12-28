Feature: Near the wreck
  A captain who lost her ship used to wake at her last port of call, the last port she had gone
  aboard, however far away that was: for a new career, the capital. Now the hauler that picks up
  her pod sets her down near where it found her: at the port nearest the place the ship was
  lost, in the same system. It holds however the ship is lost: in battle, on an asteroid, to a
  star or a stellar remnant, to a hyperdrive that wrenched the hull apart, in the throat of a
  gate that failed, and to a mutiny, where the place is where her pod was put over the side. A
  ship lost in the throat of a gate never reached the far side, so its pod is found at the gate
  it entered by, in the system it left.

  The hauler looks for a port where she can walk off the ship: one with a berth, whose owner would
  let her dock, and which she could go aboard in the ship she is about to fly, not one that would
  hold her to a cargo tether, and not one she could never leave, in a system whose gates have all
  collapsed. Where the system has no such port, it carries her to the nearest system that has one,
  through the gates or, in a multiple-star group, across to a companion star, and the insurer's
  offer then names that system too: "You wake in the infirmary at Emlipri Claim Station, in
  Emlipri." Where no such port is within 8 jumps, because links have collapsed or most owners
  refuse her, the hauler has a hyperdrive and takes her to the nearest one within 30 light-years.
  Only where there is none there either is she brought to the last port she went aboard, as she
  was before this story: docked if it will have her, on a tether if it must be, and left in space
  beside it if its owner refuses her.

  The port and the ship she will fly are settled once, when the ship is lost, and she wakes there,
  in that ship, however long she reads the offer: the game holds still while the offer is open, as
  it does for the pause menu and the Gate Transit window. It holds whether Halvorsen Mutual
  replaces the ship or lends a used Wren Skiff, and, as before, no days pass while she is carried.
  She comes to the port as if she had docked there: a system she first sees this way is charted
  like any other, and a sealed message she was carrying for that port is delivered. The port she
  wakes at is her last port of call from then on.

  The story is played in galaxy 21, where a career begins at Port Belith in Sarsarmi. Hive Shayr
  and Coan Cylinder are ports there. Saris, 1 jump away, has no port, and 3 gates: to Emlipri in
  5 days, to Oross in 7, and back to Sarsarmi in 8, so Emlipri is the nearest. Wherever her crew
  are starved, they are at rock bottom: a morale of 10, no food left in the hold, and 3 days of
  it, as in the mutiny's own story.

  The 9 rules this story adds or changes. Each has a unit test titled with the rule, which plays
  it with only its own part of the game and no page (rules 6 and 7 are the GUI's, so their tests
  load the page):
    1. A captain who loses her ship, in battle, on an asteroid, to a star or a stellar remnant,
       to a hyperdrive wrench, in the throat of a gate, or to a mutiny, wakes at the port that
       was nearest, at the moment of the loss, to where the ship was lost, in the same system,
       and 0 days pass.
    2. A port counts only if it has a berth, its owner's standing with her is not below -30,
       she could go aboard it, not by drones and not on a tether, in the ship she is about to
       fly, the replaced ship or else the lent Wren Skiff, and a ship can still leave its
       system by a gate that has not collapsed, its own or a companion star's in the same
       multiple-star group.
    3. Where the system has no such port, she wakes in the system the fewest jumps away that has
       one, 8 jumps at most, a jump being a gate that has not collapsed or a crawl between the
       stars of a multiple-star group; of several, the one the fewest days away along those
       jumps, and then the fewest light-years.
    4. With no such port within 8 jumps, she wakes at the nearest such port in light-years, 30
       light-years at most; with none there either she is brought to the last port she went
       aboard, as before this story, and is left in space beside it if its owner's standing
       with her is below -30.
    5. A ship lost in the throat of a gate is lost at the gate it entered by, in the system it
       left.
    6. The panel of the insurer's offer names the port she will wake at, after a battle as after
       a mutiny, and adds its system, as in "at Emlipri Claim Station, in Emlipri", only when
       that is not the system the ship was lost in.
    7. The game holds still while the insurer's offer is open, as for the pause menu and the
       Gate Transit window: no days pass, and the port and the ship the offer names are the
       ones she gets.
    8. In another system she wakes at the port nearest where the hauler comes in: through a
       gate, at that gate; from a companion star, 4 AU short of the star it comes to, where the
       map marks it; and by hyperdrive, at the gate ring on the side she comes from.
    9. Waking at a port makes it the last port she went aboard, charts its system if she had
       not seen it, and delivers a sealed message she was carrying for that port.

  Background:
    Given Freya Castellan, a new captain in galaxy 21
    And she has 2 deckhands and 100,000 credits

  Scenario: She wakes at the port nearest the mutiny, not at her last port of call
    Given she docks at Coan Cylinder, a port in the capital's system
    And she casts off
    When her starved crew take the ship beside Hive Shayr
    And the insurer's offer comes up
    Then it says the basic policy excludes mutiny
    And it says she wakes at Hive Shayr
    When she accepts
    Then she is docked at Hive Shayr
    And she flies a used Wren Skiff
    And no days have passed since the ship was lost

  Scenario: The mutiny rider changes the ship she wakes in, not the port
    Given she docks at the capital's shipyard and buys a Pelican Hauler
    And she buys the mutiny rider for it
    And she casts off
    When her starved crew take the ship beside Hive Shayr
    And the insurer's offer comes up
    Then it says the mutiny rider covers the loss
    And it says she wakes at Hive Shayr
    When she accepts
    Then she is docked at Hive Shayr
    And she flies a Pelican Hauler with a sound hull

  Scenario: From a system with no port, the hauler takes her through the nearest gate
    Given she has travelled gate by gate to Saris, 1 jump from the capital
    When her starved crew take the ship there
    And the insurer's offer comes up
    Then it says she wakes at Emlipri Claim Station, in Emlipri
    When she accepts
    Then she is docked at Emlipri Claim Station
    And no days have passed since the ship was lost

  Scenario: A port that would hold her to a cargo tether is passed over
    # Mioss Outer Plate is a Skeer city, too harsh for the crew of a Wren Skiff. Humans live
    # at Shanoxith Landing, the other port in Mioss.
    Given she has travelled gate by gate to Mioss, 3 jumps from the capital, with the galley kept full
    When her starved crew take the ship beside Mioss Outer Plate
    And the insurer's offer comes up
    Then it says she wakes at Shanoxith Landing
    When she accepts
    Then she is docked, aboard the station and not on a cargo tether
    And she is docked at Shanoxith Landing

  Scenario: A port that would refuse her is passed over
    # Every port within 1 jump of the capital is the Grand Sarsarmi Human Republic's. Rusty
    # Darbelyr, 2 jumps away in Yrco, belongs to the Kaivorith Ascendancy.
    Given she has cast off from the capital
    And she enters the cheat code "standing home -40"
    When her starved crew take the ship beside Hive Shayr
    And the insurer's offer comes up
    Then it says she wakes at Rusty Darbelyr, in Yrco
    When she accepts
    Then she is docked at Rusty Darbelyr

  Scenario: A ship destroyed near a port wakes its captain there
    # Her last port of call is Port Belith, where her career began.
    Given she has cast off from the capital
    When her ship is destroyed beside Hive Shayr
    And the insurer's offer comes up
    Then it says she wakes at Hive Shayr
    When she reads the offer for a minute
    Then no time has passed
    When she accepts the payout
    Then she is docked at Hive Shayr
    And she flies a Wren Skiff with a sound hull
    And no days have passed since the ship was lost

  Scenario: A ship destroyed in a system with no port wakes its captain through the nearest gate
    Given she has travelled gate by gate to Saris, 1 jump from the capital
    When her ship is destroyed
    And the insurer's offer comes up
    Then it says she wakes at Emlipri Claim Station, in Emlipri
    When she accepts the payout
    Then she is docked at Emlipri Claim Station
    And no days have passed since the ship was lost

  Scenario: A ship lost in the throat of a gate is found at the gate it entered by
    Given she has cast off from the capital
    And she is lined up at the gate to the first neighbouring system
    When the link is failing, she has no transit wards, and she presses J
    And she presses J again and the link gives way
    Then her ship is lost in the throat of the gate
    When she accepts the payout
    Then she is docked in the capital's system, at the port nearest the gate she entered by
