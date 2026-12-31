Feature: A warship on demand
  Staging a fight shouldn't take an evening of cheat codes. One code, "warship", typed into
  the box in the pause menu, puts the captain at the helm of an Ironside Cruiser, the hull
  Halvorsen sells as "a warship with a foundry in its belly", fully armed, equipped, crewed,
  and fed, and ready to fight at once. Entering it again puts the same ship right. Like every
  cheat code, it marks the career in the log for good.

  The pay chest is there because a day of flight is 20 seconds: a new captain's 3,000 credits
  would pay this crew for about 14 days, under five minutes, and an unpaid crew loses heart.
  Like any capital ship, she is too big for small gates such as those at Rosa's capital, and
  leaves by hyperdrive.

  So the code also takes a hull's name. "warship lancer" or "warship concord" arms that hull
  in the same way, as far as it has the hardpoints, bays, magazine, hangar, berths, and hold
  for it, and a Facet Lancer is a warship that fits every gate.

  The eleven rules this story adds. Each has a unit test titled with the rule, in
  tests/unit/warship.test.js, which plays it with only the port's part of the game and no page:
    1. "warship" puts the captain in an Ironside Cruiser, whatever she flies, and "warship
       NAME" in any of the 15 hulls, found by the first word typed, as the "hull" code finds
       one; a ship of another hull goes, with its weapons, modules, missiles, gates, escorts,
       marines, and residents, and nothing is paid for any of it.
    2. The hull has all 5 systems at Mk 5, strafe engines and a forward engine where it has
       the mounts, and, in the bays left over, one galley and a flak turret in each of the
       rest (3 flak turrets and a galley on the Ironside), or only the flak turret where a
       single bay is left.
    3. Every hardpoint is filled, in the order Plasma Lance, Ion Scrambler, Mass Driver, and
       Seeker Missiles, and round again: 5 on the Ironside, 4 on the Facet Lancer, and 7 on
       the Concord.
    4. The magazine is full of guided missiles, with a conventional one chosen to fire first:
       half conventional, a quarter nuclear, and a quarter antimatter in a heavy launcher's
       (16, 8, and 8 of the Ironside's 32), half conventional and half nuclear in a medium
       launcher's, and all conventional in a light launcher's (the Lancer's 6).
    5. The hangar holds every escort the hull carries (both Kestrels on the Ironside, none on
       a hull without a hangar), 3 transit wards are racked, and a Tactical HUD is fitted and
       on.
    6. The crew is topped up to 4 gunners, 3 engineers, 3 pilots, a tactician, a medic, and a
       xenolinguist, 13 specialists at 199 credits a day (204 with a new captain's one
       deckhand), of the captain's own people (humans, for a captain of the Quiet).
    7. Every specialist and deckhand already aboard stays and counts, even with too few berths
       for them, and the rest sign on in that order while berths are free: 2 gunners beside
       the deckhand in a Lancer's 3.
    8. A purse under 100,000 credits is raised to 100,000, and food staples are topped up to
       200 crates, or to half the hold, rounded down, where that is less (15 in a Lancer's 30,
       17 in a Corsair's 35), as far as there is room; a fuller purse, more food, and whatever
       else is in the hold are left alone.
    9. Hull, shields, and power are full, shields that were switched off are on again, and
       crew morale is left as it stands.
   10. Entered again for the ship she flies, the code makes good whatever has been fired,
       eaten, removed, or lost since, and signs nobody on twice; what she has fitted stays
       (a-warship-restocked.feature).
   11. The code passes no time, is named in the list of known codes, is an unknown code with
       a name no hull answers to, changes nothing once her ship is lost, and replies with the
       ship's name and the crew's pay for a day.

  Background:
    Given Rosa Lindqvist, a new captain in galaxy 21
    And she has cast off from the capital

  Scenario: A warship straight away
    When she enters the cheat code "warship"
    Then she flies an Ironside Cruiser with a sound hull
    And all five of its systems are at Mk 5
    And it has strafe engines, a forward engine, three flak turrets, and a galley
    And the game says she flies an Ironside Cruiser, with a crew paid 204 credits a day
    And no days have passed
    And her log says she cheated

  Scenario: Armed to the teeth
    When she enters the cheat code "warship"
    Then her hardpoints hold two Plasma Lances, an Ion Scrambler, a Mass Driver, and a Seeker Missiles launcher
    And her magazine holds 32 heavy guided missiles: 16 conventional, 8 nuclear, and 8 antimatter
    And a conventional missile is chosen to fire first
    And both Kestrel escorts are in her hangar
    And 3 transit wards are racked
    And her Tactical HUD is fitted and on

  Scenario: A full crew of her own people, and the money to pay them
    When she enters the cheat code "warship"
    Then her crew numbers 4 gunners, 3 engineers, 3 pilots, a tactician, a medic, and a xenolinguist
    And all 13 of them are human, as she is
    And her deckhand is still aboard
    And her purse holds 100,000 credits
    When a day passes
    Then she has paid 204 credits in wages

  Scenario: What she already had stays, and nothing is paid for her old ship
    Given Rosa has 250,000 credits, 2 deckhands, and 5 crates of medicines
    And a Kesh gunner has signed on
    And 4 light guided missiles are in her old ship's magazine
    When she enters the cheat code "warship"
    Then her crew numbers 4 gunners, 3 engineers, 3 pilots, a tactician, a medic, and a xenolinguist
    And one of the gunners is the Kesh who was already aboard
    And both deckhands are still aboard
    And her hold has 200 crates of food staples and 5 crates of medicines
    And her purse holds 250,000 credits

  Scenario: Entering the code again puts the ship right
    When she enters the cheat code "warship"
    And her shields are switched off and her power is down to 20
    And her hull is down to half, half her missiles are spent, and one of her escorts is lost
    And she jettisons her food staples from the console
    And she enters the cheat code "warship"
    Then her hull, shields, and power are full
    And her shields are switched on
    And her magazine holds 32 heavy guided missiles: 16 conventional, 8 nuclear, and 8 antimatter
    And both Kestrel escorts are in her hangar
    And her hold has 200 crates of food staples
    And her crew still numbers 13 specialists, with nobody signed on twice

  Scenario: A warship that fits every gate
    When she enters the cheat code "warship lancer"
    Then she flies a Facet Lancer with a sound hull
    And all five of its systems are at Mk 5
    And her hardpoints hold a Plasma Lance, an Ion Scrambler, a Mass Driver, and a Seeker Missiles launcher
    And it has strafe engines, a forward engine, a flak turret, and a galley
    And her magazine holds 6 light guided missiles, all conventional
    And her crew numbers 2 gunners, with her deckhand in the third berth
    And her hold has 15 crates of food staples
    And the game says she flies a Facet Lancer, with a crew paid 33 credits a day
    When she flies up to a small gate, presses J and picks a destination
    Then she crosses through the gate like any other ship

  Scenario: The plain code is always the Ironside, and a hull nobody builds is no code
    When she enters the cheat code "warship lancer"
    And she enters the cheat code "warship"
    Then she flies an Ironside Cruiser with a sound hull
    And her crew numbers 4 gunners, 3 engineers, 3 pilots, a tactician, a medic, and a xenolinguist
    When she enters the cheat code "warship dreadnought"
    Then the game says it doesn't know that code and lists the ones it does
    And she still flies her Ironside Cruiser
