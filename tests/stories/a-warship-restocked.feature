Feature: A warship restocked
  Fix: a captain who entered the "warship" code a second time, only to fill her magazine, lost
  her cargo pods, her cryobeds, and her crew quarters. The code built her a fresh Ironside
  Cruiser every time, so whatever she had fitted since the last one went over the side: her own
  choice of weapons and modules, the residents and marines who lived in them, and any gate in
  her cradle as well.

  Now the code looks at the ship under her first. Entered for the hull she already flies, it
  repairs and restocks that ship, and takes out nothing. What is spent, lost, or empty is filled
  again; what is fitted stays. It makes no odds whether the code or a shipyard gave her the
  ship, so a career saved before this fix is safe too. Entered for any other hull, it gives her
  a new ship and her old one goes, as before: plain "warship" is always the Ironside Cruiser, so
  a captain in a Concord Fleet Carrier who only wants missiles enters "warship concord".

  One thing follows from that. A captain who enters "warship skiff" in her own Wren Skiff keeps
  its Pulse Laser, where the code used to swap it for a Plasma Lance.

  The rules this story adds. Each has a unit test titled with the rule, in
  tests/unit/warship-restocked.test.js, which plays it with only the port's part of the game and
  no page. It also amends rules 1 and 10 of a-warship-on-demand.feature, which said that the old
  ship always goes, and that the code undoes whatever has been fitted since.
    1. Entered for the hull she already flies, whether the code or a shipyard gave it to her,
       "warship" repairs and restocks that ship and takes out nothing fitted to it; for any
       other hull she gets a new ship, and of all that was fitted to the old one only her HUDs
       come with her.
    2. A restocked ship keeps every cargo pod, crew quarters, and Cryobed Module: an Ironside
       Cruiser with 4, 2, and 7 of them still has a hold of 430 and 44 berths.
    3. Her weapons, facilities, and modules stay, with the residents, marines, and drones
       aboard, and so do her HUDs and the gates in her cradle.
    4. A free hardpoint gets the first weapon of the full set that she lacks, in the order
       Plasma Lance, Ion Scrambler, Mass Driver, and Seeker Missiles.
    5. A free bay gets, in this order, whichever she lacks: strafe engines and a forward engine
       (which take a bay each on a capital ship, and none on any other), a flak turret, and a
       galley, and then more flak turrets; with no bay free, nothing is added.
    6. The missiles aboard stay, and the magazine is filled up with guided ones: conventional up
       to their share, then nuclear, and then antimatter, while there is room. The kind she had
       chosen to fire stays chosen while she has any.
    7. The crew is topped up while berths are free, those of her crew quarters counted, and food
       staples to 200 crates or half the hold, with her pods and cryobeds counted.
    8. The rest is put right as it was before: all 5 systems at Mk 5, hull, shields, and power
       full, every escort sound and in the hangar, 3 transit wards, the Tactical HUD on, and at
       least 100,000 credits.
    9. The reply to a restock says so: "Your Ironside Cruiser is repaired and restocked, and
       nothing fitted was taken out: 5 weapons, 32 missiles, 2 escorts, 3 transit wards, and a
       crew of 14 paid 204 credits a day."

  Background:
    Given Rosa Lindqvist, a new captain in galaxy 21
    And she has cast off from the capital

  Scenario: Restocking keeps her cargo pods, her crew quarters, and her cryobeds
    When she enters the cheat code "warship"
    And she looks over the modules at an outfitter
    And she fits 4 cargo pods, 2 crew quarters, and 7 Cryobed Modules there
    And she has cast off
    And her hull is down to half, half her missiles are spent, and one of her escorts is lost
    And she enters the cheat code "warship"
    Then her ship still has 4 cargo pods, 2 crew quarters, and 7 Cryobed Modules
    And her hold takes 430 units of cargo
    And her ship has 44 berths
    And her hull, shields, and power are full
    And her magazine holds 32 heavy guided missiles: 16 conventional, 8 nuclear, and 8 antimatter
    And both Kestrel escorts are in her hangar
    And the game says her Ironside Cruiser is repaired and restocked, and that nothing fitted was taken out

  Scenario: The weapons and modules she chose stay, and so do the people who live in them
    When she enters the cheat code "warship"
    And she looks over the modules at an outfitter
    And she has the Ion Scrambler removed
    And she fits a Mining Laser at the outfitter
    And she has the Flak Turret removed
    And she has the Flak Turret removed
    And she fits a Habitat module at the outfitter
    And she fits a Barracks module at the outfitter
    And she has cast off
    And she enters the cheat code "warship"
    Then her hardpoints hold two Plasma Lances, a Mining Laser, a Mass Driver, and a Seeker Missiles launcher
    And her bays hold a flak turret, a galley, a Habitat module, and a Barracks module
    And 5,000 residents and 100 marines are still aboard

  Scenario: Only what is empty is filled
    When she enters the cheat code "warship"
    And she looks over the modules at an outfitter
    And she has the Ion Scrambler removed
    And she has the Flak Turret removed
    And she has the strafe engines removed
    And she has cast off
    And she enters the cheat code "warship"
    Then her hardpoints hold two Plasma Lances, an Ion Scrambler, a Mass Driver, and a Seeker Missiles launcher
    And it has strafe engines, a forward engine, three flak turrets, and a galley

  Scenario: The missiles she chose stay in the magazine
    When she enters the cheat code "warship"
    And her magazine is down to 3 guided and 5 unguided conventional missiles
    And she enters the cheat code "warship"
    Then her magazine holds 16 guided and 5 unguided conventional missiles, 8 nuclear, and 3 antimatter

  Scenario: A ship she bought herself is armed around what she fitted
    Given Rosa has 250,000 credits
    When she docks at the capital's shipyard and buys a Kestrel Interceptor
    And she fits a cargo pod at the outfitter
    And she has cast off
    And she enters the cheat code "warship kestrel"
    Then she flies a Kestrel Interceptor with a sound hull
    And all five of its systems are at Mk 5
    And her hardpoints hold a Pulse Laser, a Plasma Lance, and an Ion Scrambler
    And her hold takes 25 units of cargo
    And the game says her Kestrel Interceptor is repaired and restocked, and that nothing fitted was taken out

  Scenario: Another hull is still a new ship
    When she enters the cheat code "warship"
    And she looks over the modules at an outfitter
    And she fits 4 cargo pods, 2 crew quarters, and 7 Cryobed Modules there
    And she has cast off
    And she enters the cheat code "warship concord"
    Then she flies a Concord Fleet Carrier with a sound hull
    And her ship has no cargo pods, crew quarters, or Cryobed Modules
    And the game says she flies a Concord Fleet Carrier, with a crew paid 204 credits a day
