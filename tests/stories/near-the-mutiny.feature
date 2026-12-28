Feature: Near the mutiny
  A captain put over the side by her crew used to wake at her last port of call, the last port
  she had gone aboard, however far away that was: for a new career, the capital. Now the hauler
  that picks up her pod sets her down near where it found her: at the port nearest the mutiny,
  in the same system.

  The hauler only takes her where she can walk off the ship: a port with a berth, whose owner
  would let her dock, and which she could go aboard in the ship she is about to fly, so that she
  never wakes on a cargo tether. Where the system has no such port, it carries her to the
  nearest system that has one, through the gates or, in a multiple-star group, across to a
  companion star, and the insurer's offer then names that system too: "you wake in the infirmary
  at Emlipri Claim Station, in Emlipri." It holds whether Halvorsen Mutual replaces the ship
  under the mutiny rider or lends a used Wren Skiff, and, as before, no days pass. A system she
  first sees this way is charted like any other, and a sealed message she was carrying is still
  with her, and is delivered if she wakes at its port. A ship lost in battle does not change: its
  captain wakes at her last port of call.

  The story is played in galaxy 21, where a career begins at Port Belith in Sarsarmi. Hive Shayr
  and Coan Cylinder are ports there; Saris, 1 jump away, has no port, and Emlipri is its nearest
  neighbour, through a 5-day gate. Wherever her crew are starved, they are at rock bottom: a
  morale of 10, no food left in the hold, and 3 days of it, as in the mutiny's own story.

  The rules this story adds or keeps. Each has a unit test titled with the rule, which plays it
  with only its own part of the game and no page (rule 5 is the panel's, so its test loads the
  page):
    1. After a mutiny the captain wakes at the port that was nearest, at the moment her pod was
       put over the side, to where that happened, in the system of the mutiny, with the mutiny
       rider or without it, and 0 days pass.
    2. A port counts only if it has a berth, its owner's standing with her is not below -30, and
       she could go aboard it in the ship she is about to fly: the replaced ship if the rider
       covers the loss and she can pay the deductible, and otherwise the lent Wren Skiff.
    3. Where the system of the mutiny has no such port, she wakes in the system the fewest jumps
       away that has one, 8 jumps at most, a jump being a gate that still passes ships or a
       crawl between the stars of a multiple-star group; of several, the one the fewest days
       away, and then the fewest light-years; at the port nearest where the hauler comes in.
    4. With no such port within 8 jumps, she wakes at the last port she went aboard.
    5. The insurer's offer names that port, adding its system, as in "at Emlipri Claim Station,
       in Emlipri", only when that is not the system of the mutiny, and she wakes there however
       long she takes to accept.
    6. A ship lost in battle wakes its captain at the last port she went aboard, however near
       another port is, and the port she woke at after a mutiny is that port from then on.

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
    And no days have passed since the mutiny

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
    And no days have passed since the mutiny

  Scenario: A port that would hold her to a cargo tether is passed over
    # Mioss Outer Plate is a Skeer city, too harsh for the crew of a Wren Skiff. Humans live
    # at Shanoxith Landing, the other port in Mioss.
    Given she has travelled gate by gate to Mioss, 3 jumps from the capital, buying food on the way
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

  Scenario: A ship lost in battle still goes back to her last port of call
    Given she has cast off from the capital
    When her starved crew take the ship beside Hive Shayr
    And the insurer's offer comes up
    And she accepts
    Then she is docked at Hive Shayr
    When she casts off
    And her ship is destroyed beside Coan Cylinder
    And she accepts the payout
    Then she is docked at Hive Shayr
