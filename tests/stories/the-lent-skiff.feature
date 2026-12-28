Feature: The lent skiff
  Fix: a captain who lost her ship to mutineers woke in the used Wren Skiff that Halvorsen
  Mutual lends, and found the stolen ship's strafe engines still under her hands. A forward
  engine came along too, unseen: a Wren Skiff has no mount for one, so it did nothing but draw
  1.2 power, and then turned up, fitted and free, in the next hull that had the mount.

  So a lent skiff has no strafe engines and no forward engine, each time Halvorsen lends one:
  after a mutiny without the rider, and to a captain who cannot pay the deductible. The offer
  says so before she accepts, straight after "a used Wren Skiff": "The skiff has no strafe
  engines or forward engine, whatever your lost Kestrel Interceptor carried." Any outfitter
  will fit a Wren Skiff with new strafe engines, at 35% of its main drive.

  A ship the insurer replaces does not change: for the deductible (12% of the hull's price on
  Medium: 5,520 credits for a Kestrel Interceptor) it comes back as it was fitted. Cargo,
  missiles, and, after a mutiny, the crew are lost either way; cargo pods and crew quarters
  only when a skiff is lent. A skiff lent before this fix keeps what it has.

  The rules this story adds or keeps. Each has a unit test titled with the rule, which plays it
  with only its own part of the game and no page (rules 3 and 6 are the panel's, so their tests
  load the page):
    1. A Wren Skiff lent by Halvorsen Mutual, after a mutiny without the rider or to a captain
       who cannot pay the deductible, has no strafe engines and no forward engine, whatever
       the lost ship carried.
    2. A forward engine lost with the ship draws none of its 1.2 power aboard the lent Wren
       Skiff, and is not fitted in the next hull bought with a mount for one.
    3. Whenever a Wren Skiff is to be lent, the insurer's offer says, straight after "a used
       Wren Skiff" and with the lost ship's name: "The skiff has no strafe engines or forward
       engine, whatever your lost Kestrel Interceptor carried."
    4. A ship the insurer replaces for the deductible, 12% of the hull's price on Medium, comes
       back with its strafe engines and its forward engine fitted.

  The wider part, below the comment line near the end, is David's to keep or cut. By the same
  slip the lent skiff kept the lost ship's system upgrades, first weapon, first facility,
  transit wards, HUDs, and, from a capital ship, its escort craft and the gates in its cradle:
  an Ironside Cruiser taken by mutineers handed back a Mk 5 skiff with a Plasma Lance, a flak
  turret, 3 transit wards, and a Tactical HUD. With the wider part the offer says instead: "The
  skiff comes as the yard built it: nothing fitted to your lost Kestrel Interceptor comes with
  it." A captain who loses a suit locker or a hardsuit bay this way can wake at a port that now
  deals with her only through a cargo tether, and she can still cast off and fly on. The mutiny
  rider is insurance and not a fitting, so it stays as it is, outside this story. Its rules:
    5. A lent Wren Skiff is as the yard built it: all 5 systems at Mk 0, 1 Pulse Laser in its
       1 hardpoint, its 1 facility bay empty, 0 transit wards, no HUDs, no escort craft, and
       no gates in a cradle.
    6. Whenever a Wren Skiff is to be lent, the insurer's offer says, straight after "a used
       Wren Skiff" and with the lost ship's name: "The skiff comes as the yard built it:
       nothing fitted to your lost Kestrel Interceptor comes with it."
    7. A ship the insurer replaces for the deductible comes back with its system upgrades,
       weapons, facilities, transit wards, HUDs, cargo pods, crew quarters, escort craft, and
       gates as they were.

  Background:
    Given Nadia Brandt, a new captain in galaxy 21
    And she has no food in the hold, 100,000 credits, and a crew morale of 10

  Scenario: A skiff lent after a mutiny has no strafe engines
    Given she flies a Wren Skiff with strafe engines
    And she has cast off from the capital
    When 3 days pass
    And the insurer's offer comes up
    Then it says the basic policy excludes mutiny
    And it says the skiff has no strafe engines or forward engine, whatever her lost Wren Skiff carried
    When she accepts
    Then she flies a used Wren Skiff
    When she looks over the engines at the outfitter
    Then her ship has no strafe engines
    When she buys strafe engines at the outfitter
    Then her captain's console shows strafe engines at 35% of her main drive

  Scenario: A forward engine does not ride along unseen
    Given she flies a Kestrel Interceptor with strafe engines and a forward engine
    And she has cast off from the capital
    When 3 days pass
    And the insurer's offer comes up
    And she accepts
    Then she flies a used Wren Skiff
    And her ship draws no more power than a new captain's Wren Skiff
    When she docks at the capital's shipyard and buys a Kestrel Interceptor
    And she looks over the engines at the outfitter
    Then her ship has no strafe engines
    And her ship has no forward engine

  Scenario: The mutiny rider brings the engines back
    Given she flies a Kestrel Interceptor with strafe engines and a forward engine
    And she buys the mutiny rider for it
    And she has cast off from the capital
    When 3 days pass
    And the insurer's offer comes up
    Then it says the mutiny rider covers the loss
    When she accepts
    Then she flies a Kestrel Interceptor with a sound hull
    And she has paid the usual deductible
    When she looks over the engines at the outfitter
    Then it lists her strafe engines and her forward engine as fitted

  Scenario: A captain who cannot pay the deductible gets a skiff without them
    Given she flies a Kestrel Interceptor with strafe engines and a forward engine
    And she has 1 credit
    And she has cast off from the capital
    When her ship is destroyed
    And the insurer's offer comes up a couple of seconds later
    Then it says she cannot pay the deductible
    And it says the skiff has no strafe engines or forward engine, whatever her lost Kestrel Interceptor carried
    When she accepts
    Then she flies a used Wren Skiff
    And her ship draws no more power than a new captain's Wren Skiff
    When she looks over the engines at the outfitter
    Then her ship has no strafe engines

  # ---------- the wider part: everything else that was fitted to the lost ship ----------
  # David has not yet chosen this part. For the engines only, cut from the comment line above
  # to the end of the file, with rules 5 to 7 and their paragraph in the prose. If it is kept,
  # the engines-only sentence gives way to the wider one: drop rule 3, its sentence in the
  # prose, and the two "it says the skiff has no strafe engines or forward engine" steps above.

  Scenario: A skiff lent after a mutiny is as the yard built it
    Given she has cast off from the capital
    And she enters the cheat code "warship"
    And she has no food in the hold
    When 3 days pass
    And the insurer's offer comes up
    Then it says the skiff comes as the yard built it, with nothing fitted to her lost Ironside Cruiser
    When she accepts
    Then she flies a used Wren Skiff
    When she looks over the engines at the outfitter
    Then all five of its systems are at Mk 0
    And her hardpoints carry only a Pulse Laser
    And her one facility bay is free
    And her ship has no strafe engines
    And 0 transit wards are racked
    And her console has no Tactical HUD

  Scenario: A captain who cannot pay the deductible gets the same plain skiff
    Given she has cast off from the capital
    And she enters the cheat code "warship"
    And she has 1 credit
    When her ship is destroyed
    And the insurer's offer comes up a couple of seconds later
    Then it says the skiff comes as the yard built it, with nothing fitted to her lost Ironside Cruiser
    When she accepts
    Then she flies a used Wren Skiff
    When she looks over the engines at the outfitter
    Then all five of its systems are at Mk 0
    And her hardpoints carry only a Pulse Laser
    And 0 transit wards are racked

  Scenario: A replaced ship comes back with everything
    Given she has cast off from the capital
    And she enters the cheat code "warship"
    And she has 1,000,000 credits
    When her ship is destroyed
    And the insurer's offer comes up a couple of seconds later
    And she accepts
    Then she flies an Ironside Cruiser with a sound hull
    And she has paid the usual deductible
    And all five of its systems are at Mk 5
    And it has strafe engines, a forward engine, three flak turrets, and a galley
    And both Kestrel escorts are in her hangar
    And 3 transit wards are racked
    And her Tactical HUD is fitted and on
