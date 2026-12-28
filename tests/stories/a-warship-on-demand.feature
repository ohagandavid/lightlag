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

  The eight rules this story adds. Each has a unit test titled with the rule, in
  tests/unit/warship.test.js, which plays it with only the port's part of the game and no page:
    1. "warship" puts the captain in an Ironside Cruiser with all 5 systems at Mk 5, strafe
       engines, a forward engine, 3 flak turrets, and a galley; whatever she flew before goes,
       with its weapons, modules, missiles, marines, and residents, and nothing is paid for
       any of it.
    2. Its 5 hardpoints hold 2 Plasma Lances, an Ion Scrambler, a Mass Driver, and a Seeker
       Missiles launcher, and its magazine holds 32 heavy guided missiles: 16 conventional,
       chosen to fire first, 8 nuclear, and 8 antimatter.
    3. Its hangar holds both Kestrel escorts, 3 transit wards are racked, and a Tactical HUD is
       fitted and on.
    4. The crew is topped up to 4 gunners, 3 engineers, 3 pilots, a tactician, a medic, and a
       xenolinguist, 13 specialists at 199 credits a day (204 with a new captain's one
       deckhand), of the captain's own people (humans, for a captain of the Quiet); every
       specialist and deckhand already aboard stays and counts, and the rest sign on in that
       order while berths are free.
    5. A purse under 100,000 credits is raised to 100,000, and the hold is topped up to 200
       crates of food staples as far as there is room; a fuller purse, and whatever else is
       in the hold, are left alone.
    6. Hull, shields, and power are full, shields that were switched off are on again, and
       crew morale is left as it stands.
    7. Entered again, "warship" puts the ship back to exactly this, whatever has been fitted,
       fired, eaten, or lost since, and signs nobody on twice.
    8. "warship" passes no time, is named in the list of known codes, is an unknown code with
       anything after it, and replies with the ship's name and the crew's pay for a day.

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
