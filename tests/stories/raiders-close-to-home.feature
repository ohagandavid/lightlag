Feature: Raiders close to home
  A board may post a bounty on raiders in its own system, and its text promised "They'll find you
  when you arrive." A captain already there could not arrive: the pack was put out only on
  entering the system, so none came, and leaving to come back through a gate ran the 12 days out
  in transit and cost 4 standing. Three more slips in the same rule: a pack was put out once
  only, so a save loaded in the middle of a hunt came back to an empty system; a captain who lost
  her ship to the pack woke at the station with "N left" and nothing to hunt; and a marked raider
  that a patrol destroyed was gone but still owed. In each, the bounty could only lapse.

  Now a bounty signed in its own system puts its pack out at once, waiting off the dock, and a
  pack still owed is out again every time the captain comes into its system: through a gate, by
  hyperdrive, across from a companion star, or on loading a save made there. Waking at a station
  after the ship is lost keeps the pack too. A marked raider counts toward its bounty whoever
  destroys it, though only the captain's own kills earn her standing and the local 120 to 380
  credits. "Home" is every port in the system, not the capital alone.

  Boards still post bounties on their own systems, the pay is unchanged, and so is the deadline:
  the gate days there plus 12, which is 12 days at home, and enough with the pack waiting. It
  buys no time for leaving a hunt part done: a captain who goes out through a gate and comes back
  finds the raiders she left only if the trip fits in the days she has, which takes a link of 5
  days or less. A hyperdrive is slower than the gates and will not do it.

  The eight rules this story changes. Each has a unit test titled with the rule, which plays it
  with only the part of the game named after it and no page:
    1. A bounty on the board's own system ends "They'll find you when you leave the dock.", and
       any other ends "They'll find you when you arrive." (society)
    2. Signing a bounty in port in its own system puts its whole pack out at once, 2,500 to 5,000
       from the system's centre; a bounty on any other system puts nothing out until the ship
       arrives there. (port)
    3. Signing a bounty in port in its own system notes "Bounty target located in <system>,
       waiting for you to leave the dock. Marked red on radar." (port)
    4. Every entry to a bounty's system puts out the raiders still owed, 2,500 to 5,000 from the
       system's centre and with their armour whole. (flight)
    5. The first time a pack is put out on arrival the note reads "Bounty target located in
       <system>. Marked red on radar.", and every time after it reads "Bounty target still in
       <system>: N left. Marked red on radar." (flight)
    6. A bounty that is done, abandoned, or lapsed puts out no raiders. (flight)
    7. A marked raider destroyed by any ship takes 1 off what its bounty still owes, and the last
       one completes the contract. (flight)
    8. Waking at a station after the ship is lost keeps a bounty's pack: a marked raider within
       2,500 of the dock is moved out to 2,500 to 5,000 from it, and not removed. (port)

  Background:
    Given Ilse Varga, a new captain in galaxy 35

  # ---------- a bounty on the system she is in ----------
  # In galaxy 35 the capital's own board posts no bounty on its system in the first 60 days. On
  # day 10 Annox Ring, another port of the same system, posts one on 4 raiders for 3,800 credits.

  Scenario: A bounty signed at home has its pack waiting off the dock
    # Fix: signing put no raiders anywhere, in port or after casting off, and the contract could
    # only lapse.
    Given 10 days pass
    And Ilse docks at Annox Ring, a port in the capital's system
    And its contract board offers a bounty on 4 raiders in that same system, due in 12 days
    When Ilse accepts it
    Then a note says the bounty target is located in this system, waiting for her to leave the dock
    And her contracts list shows 4 left
    When she casts off
    Then 4 marked raiders are waiting for her
    When she destroys them all
    Then the bounty is complete and has paid at least 3,800 credits

  Scenario: A home bounty says where its raiders will find her
    # Fix: the board read "They'll find you when you arrive." of a system she was already in.
    Given 10 days pass
    And Ilse docks at Annox Ring, a port in the capital's system
    And its contract board offers a bounty on 4 raiders in that same system, due in 12 days
    Then that bounty ends "They'll find you when you leave the dock."
    And the bounty on Liorvor Stilthall's board, on raiders in Rarafi, ends "They'll find you when you arrive."

  Scenario: A captain who loses her ship to the pack wakes with the hunt still on
    # Fix: the hauler that drops her "somewhere quiet" cleared every raider within 2,500 of the
    # dock, the marked ones included, and the pack was never put out again.
    Given 10 days pass
    And Ilse docks at Annox Ring, a port in the capital's system
    And its contract board offers a bounty on 4 raiders in that same system, due in 12 days
    When Ilse accepts it
    And she casts off
    And she destroys one of them
    And her ship is destroyed
    And she accepts the payout
    Then she is docked at Annox Ring
    And her contracts list shows 3 left
    When she casts off
    Then 3 marked raiders are waiting for her
    And none of them is within 2,500 of the dock

  Scenario: A raider the patrols destroy still counts
    # Fix: only the captain's own kills came off the bounty, so a marked raider lost to a patrol
    # was gone from the system and owed for good.
    Given 10 days pass
    And Ilse docks at Annox Ring, a port in the capital's system
    And its contract board offers a bounty on 4 raiders in that same system, due in 12 days
    When Ilse accepts it
    And she casts off
    And a human patrol destroys one of the marked raiders
    Then her contracts list shows 3 left
    And she has been paid nothing for it, and her standing is as it was
    When she destroys them all
    Then the bounty is complete and has paid at least 3,800 credits

  # ---------- a hunt left part done ----------

  Scenario: A save made in the middle of a hunt loads with the hunt still on
    # Fix: a save loaded in the bounty's system came back with no raiders in it.
    Given Ilse has signed a bounty on 3 raiders in a nearby system
    When she casts off and travels there
    And she destroys one of them
    And she saves the game from the menu
    And she loses everything
    And she loads the last save from the menu
    Then she is in the same system on the same day
    And 2 marked raiders are waiting for her
    And a note says the bounty target is still in that system, with 2 left
    And her contracts list shows 2 left

  Scenario: Raiders left behind are still there when she comes back in time
    # Fix: the pack was put out once only; after she left, the system stayed empty of it and the
    # contracts list went on showing "2 left" with nothing to hunt.
    # Zanaknox is 7 gate days from the capital, so the bounty is due on day 19 and she arrives on
    # day 7. Its shortest link takes 4 days: out and back is 8, and she returns on day 15.
    Given Ilse has signed a bounty on 3 raiders in Zanaknox, 7 gate days away
    When she casts off and travels there
    Then 3 marked raiders are waiting for her
    When she destroys one of them
    And she jumps through Zanaknox's 4-day gate and back
    Then it is day 15, and the bounty has 4 days left
    And 2 marked raiders are waiting for her
    And a note says the bounty target is still in that system, with 2 left
    When she destroys them all
    Then the bounty is complete and has paid at least 3,000 credits

  Scenario: A longer way round costs her the bounty
    # Unchanged, and played so that it stays true: the deadline allows nothing for coming back.
    # The nearby system is 7 gate days away and its shortest link takes 7, so she is back on day
    # 21, two days after the bounty lapsed.
    Given Ilse has signed a bounty on 3 raiders in a nearby system
    When she casts off and travels there
    And she destroys one of them
    And she jumps through a gate to a neighbouring system and back
    Then she has no contracts left
    And whoever posted it thinks less of her
    And no marked raiders are waiting for her

  Scenario: A bounty that is over leaves no raiders behind it
    Given Ilse has signed a bounty on 3 raiders in a nearby system
    When she casts off and travels there
    And she destroys one of them
    And she abandons the bounty from the console
    And she jumps through a gate to a neighbouring system and back
    Then no marked raiders are waiting for her
