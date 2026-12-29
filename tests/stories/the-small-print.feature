Feature: The small print
  Rules a captain runs into sooner or later, which no story had ever played: cargo over the
  side, crew put ashore, contracts dropped or paid off, customs, a berth refused, a landing gone
  wrong, a wreck that bites, and a shipyard that won't take the trade. The game plays as before,
  except where a scenario is marked "Fix": six slips that playing these rules turned up, mended.

  The six rules this story changes. Each has a unit test titled with the rule, in
  tests/unit/small-print.test.js, which plays it with only its own part of the game and no page:
    1. Jettisoned cargo is pushed clear astern; the ship's own tractor never draws it back, and
       its scoop leaves it alone for 10 seconds.
    2. Plotting a route to a contract in the system the ship is already in notes that no jump is
       needed.
    3. Every survey contract for a system counts each new survey there, so one survey can pay off
       two contracts.
    4. What nests in a wreck wakes 300 to 600 from the ship.
    5. A medic halves the risk to a landing party, and does nothing for drones.
    6. A world first surveyed on foot counts in the captain's tally of surveys.

  Background:
    Given Ilse Varga, a new captain in galaxy 21

  # ---------- from the captain's console ----------

  Scenario: Cargo put over the side stays over the side
    # Fix: the ship's own scoop used to draw the crates straight back in within a second, unless
    # she was flying flat out. Now jettisoned crates are pushed clear astern; the tractor never
    # draws them back, and the scoop leaves them alone for 10 seconds. After that she can fly
    # over them to take them back, until they are lost after 90 seconds like any loose cargo.
    Given Ilse has cast off from the capital
    When she jettisons her food staples from the console
    Then her hold is empty
    And 12 crates of food staples drift astern of her ship
    When ten seconds pass
    Then her hold is empty again
    When she flies back over the crates
    Then she has 12 crates of food staples again

  Scenario: A specialist put ashore takes their wage and their skill along
    Given Ilse has 2 deckhands
    And a Kesh gunner has signed on
    And a human medic has signed on
    And she has cast off from the capital
    When she dismisses the medic from the console
    Then her crew list names only the gunner
    And no medic stands by for her landing parties
    When she dismisses both deckhands
    Then no deckhands are left, and the console offers none to dismiss
    When a day passes
    Then she has paid 14 credits in wages

  Scenario: A contract can be abandoned, at a cost
    Given Ilse has 50,000 credits, 8 cargo pods, and 60 crates of food staples
    And the contract board at the capital offers a delivery or a courier run
    When she accepts it
    And she casts off and abandons it from the console
    Then she has no contracts left
    And whoever posted it thinks 3 points less of her
    And the contract is gone from the board where she took it

  Scenario: Plotting a route from the contract list
    Given Ilse holds a courier run to a port three jumps away
    When she plots a route to it from the Contracts tab
    Then a note gives the route as 3 jumps, and the days in transit its gates take
    And the route plotted is the fastest chain of gates there

  Scenario: A contract that ends in this system needs no route
    # Fix: the note used to read "No safe route to <this system> found within reach."
    # It now reads "No jump needed: you are already in the <this system> system."
    Given Ilse holds a mining contract that ends at the capital
    When she plots a route to it from the Contracts tab
    Then a note says no jump is needed, as she is already in that system

  Scenario: No route across collapsed links
    Given Ilse holds a courier run to a port three jumps away
    And every link out of the capital's system has collapsed
    When she plots a route to it from the Contracts tab
    Then a note says no safe route was found within reach
    And no route is plotted

  # ---------- coming alongside ----------

  Scenario Outline: Customs at a lawful port fine by the crate
    A lawful government searches four holds in ten. The fine is 300 credits, and 40 more for
    each crate of dreamspore, though never more than the captain has.

    Given Ilse has <credits> credits and <crates> crates of dreamspore
    And she has cast off from the capital
    When she docks at the capital again and customs search her hold
    Then the dreamspore is confiscated
    And a note says customs found <crates> units and fined her <fine> credits
    And she has paid <paid> credits of the fine
    And the port's government thinks 5 points less of her
    And customs had 4 chances in 10 of searching

    Examples:
      | credits | crates | fine | paid |
      | 3,000   | 2      | 380  | 380  |
      | 3,000   | 5      | 500  | 500  |
      | 200     | 5      | 500  | 200  |

  Scenario: Customs do not search every hold
    Given Ilse has 3,000 credits and 5 crates of dreamspore
    And she has cast off from the capital
    When she docks at the capital again and customs wave her through
    Then she has kept her dreamspore and paid no fine

  Scenario: A lawful evil government searches six holds in ten and fines double
    Given Ilse has 3,000 credits, plenty of food, and 5 crates of dreamspore
    And she has cast off from the capital
    And a port of a lawful evil government lies within eight jumps
    And its people neither like nor dislike her
    When she flies there, docks, and customs search her hold
    Then the dreamspore is confiscated
    And a note says customs found 5 units and fined her 1,000 credits
    And customs had 6 chances in 10 of searching

  Scenario: Where the government is not lawful, nobody looks
    Given Ilse has 3,000 credits, plenty of food, and 5 crates of dreamspore
    And she has cast off from the capital
    And a port of a government that is not lawful lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks, with customs ready to search if they may
    Then she has kept her dreamspore and paid no fine

  Scenario: Customs cannot search a ship that trades through a tether
    Given Ilse has 3,000 credits, plenty of food, and 5 crates of dreamspore
    And she has cast off from the capital
    And a lawful port too harsh for her crew lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks, with customs ready to search if they may
    Then she can only trade through a cargo tether
    And she has kept her dreamspore and paid no fine

  Scenario: No berth while she is under attack
    Given Ilse has cast off from the capital
    When she asks the capital for a berth with a raider 800 away
    Then she is told "Docking clamps refuse to engage while you are under attack."
    And she is flying
    When she asks again with the raider 1,000 away
    Then she is docked at the capital

  # ---------- contracts paid off ----------

  Scenario: A mining contract pays when the goods are in the hold
    Given Ilse has 8 cargo pods
    And the contract board at the capital offers a mining contract
    When she accepts it
    And she casts off and docks there again one unit short
    Then the contract is still open, and nothing has been taken from her hold
    When she casts off and docks there again with two units to spare
    Then the contract's goods are taken from her hold, leaving the two spare
    And she is paid at least the agreed fee
    And whoever posted it thinks 4 points more of her
    And she has no contracts left

  Scenario: A survey contract pays on the last scan
    Given Ilse has signed a contract to survey 2 worlds in a nearby system
    When she casts off and travels there
    And she scans an unsurveyed world from orbit
    Then her contract list shows 1 of 2 worlds surveyed
    When she scans another unsurveyed world from orbit
    Then the survey fee is paid, and she has no contracts left

  Scenario: A world surveyed on foot counts toward a survey contract, and in her tally
    # Fix: a world surveyed by a landing party used to be left out of the console's count of
    # surveys, though one scanned from orbit was counted.
    Given Ilse flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And she has signed a contract to survey 1 world in a nearby system
    When she casts off and travels there
    And she lands on an unsurveyed world and sends a landing party
    Then the survey fee is paid, and she has no contracts left
    And her console counts 1 survey

  Scenario: Two survey contracts for one system are both paid by the same scans
    # Fix: the second contract used to miss the scan that paid off the first, and needed a
    # third world scanned.
    Given Ilse has signed two contracts to survey 2 worlds in a nearby system
    When she casts off and travels there
    And she scans an unsurveyed world from orbit
    And she scans another unsurveyed world from orbit
    Then both survey fees are paid, and she has no contracts left

  # ---------- on the ground ----------

  Scenario: A landing party can come to grief
    Given Ilse flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And she has 2 deckhands
    And an uninhabited world of hazard 3 or 4 lies within eight jumps
    When Ilse flies there and lands
    And she sends a landing party that meets with the worst of accidents
    Then the report reads "A deckhand was lost in a suit breach. The crew are shaken (morale −10)."
    And she is down to 1 deckhand, and morale has fallen by 10

  Scenario: With a medic standing by, the party comes home hurt but whole
    Given Ilse flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And she has 2 deckhands
    And a human medic has signed on
    And an uninhabited world of hazard 3 or 4 lies within eight jumps
    When Ilse flies there and lands
    And she sends a landing party that meets with the worst of accidents
    Then the report reads "A crew member was injured; they will recover (morale −10)."
    And she still has both deckhands, and morale has fallen by 10

  Scenario Outline: How often a landing party comes to grief
    The risk is 8 in 100, plus 7 for each level of hazard, less 5 for each level of tolerance
    the crew have to spare, and never less than 3. A medic or a medbay halves it.

    Given Ilse flies a Guild Pathfinder fitted to stand hazard <tolerance>
    And she has <medic> aboard
    And an uninhabited world of hazard <hazard> lies within eight jumps
    When Ilse flies there and lands
    Then a landing party there comes to grief <risk> times in 100

    Examples:
      | hazard | tolerance | medic    | risk |
      | 1      | 5         | no medic | 3    |
      | 3      | 3         | no medic | 29   |
      | 3      | 5         | no medic | 19   |
      | 4      | 4         | no medic | 36   |
      | 4      | 4         | a medic  | 18   |

  Scenario: A site already picked over gives nothing more for twenty days
    Given Ilse flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And an uninhabited world of hazard 3 or 4 lies within eight jumps
    When Ilse flies there and lands
    And she sends a landing party, lifts off, and lands again
    Then she is told her crew already picked the site over
    When she comes back 21 days later
    Then she can send a landing party

  Scenario: A drone can be lost on the surface, and the factory builds another
    Given Ilse flies a Concord Fleet Carrier with a Drone factory
    When she lands on a world whose hazard exceeds her environment tolerance
    And she sends the drones down and one goes silent
    Then the report reads "One drone went silent on the surface. The crew, safe aboard, watched its feed cut out."
    And she is one drone short
    When she lifts off and a day passes
    Then the drone factory has built a replacement

  Scenario Outline: Drones are lost as often as a crew would come to grief, medic or no medic
    A Concord Fleet Carrier's crew can stand hazard 2. Where the hazard is beyond the crew,
    each level beyond adds 5 to the risk instead of taking it off.
    # Fix: a medic or a medbay used to halve the chance of losing a drone, as it does the
    # chance of an accident to the crew.

    Given Ilse flies a Concord Fleet Carrier with a Drone factory
    And she has <medic> aboard
    And an uninhabited world of hazard <hazard> lies within eight jumps
    When Ilse flies there and lands
    Then drones sent down there are lost <risk> times in 100

    Examples:
      | hazard | medic    | risk |
      | 3      | no medic | 34   |
      | 4      | no medic | 46   |
      | 4      | a medic  | 46   |

  # ---------- aboard a wreck ----------

  Scenario: Something was nesting in the wreck
    # Fix: the trap means to wake its two creatures 300 to 600 from the ship. The rule that
    # keeps newly arrived ships clear of the captain used to move them 1,200 further off, often
    # too far for them to notice her at all.
    Given Ilse has cast off from the capital
    And a derelict drifts within eight jumps
    And something has made its nest in that wreck
    When Ilse flies there and boards
    Then the boarding report warns "Something was nesting in the hull. It is awake now."
    And two angry creatures are loose within 600 of her ship
    When she casts off
    Then both creatures turn on her

  Scenario: A wreck can be bait
    Given Ilse has cast off from the capital
    And a derelict drifts within eight jumps
    And raiders have left that wreck as bait
    When Ilse flies there and boards
    Then the boarding report warns "Proximity alarm: it was bait. Raiders closing in!"
    And two raiders, and one more for each tier of the wreck, are closing in

  # ---------- at the shipyard ----------

  Scenario: A shipyard won't trade her into a hull too small for her cargo
    Given Ilse docks at the capital's O'Neill cylinder
    And she has 1,000,000 credits
    When she buys a Pelican Hauler at the shipyard
    And she carries 10 crates of food staples
    And she holds a contract to haul 50 sealed crates
    And she tries to buy a Kestrel Interceptor
    Then a note says "Your cargo (60) won't fit in the Kestrel Interceptor (15). Sell some first."
    And she flies a Pelican Hauler
    And the yard has charged her nothing

  Scenario: Nor into one without berths for her crew and passengers
    Given Ilse docks at the capital's O'Neill cylinder
    And she has 1,000,000 credits
    When she buys a Pelican Hauler at the shipyard
    And she has 3 deckhands
    And she holds a contract to carry 2 passengers
    And she tries to buy a Kestrel Interceptor
    Then a note says "Your crew and passengers won't fit in 2 berths."
    And she flies a Pelican Hauler
    And the yard has charged her nothing

  Scenario: Guns the new hull has no hardpoint for are sold at half price
    Given Ilse docks at the capital's O'Neill cylinder
    And she has 1,000,000 credits
    When she buys a Kestrel Interceptor at the shipyard
    And she mounts a mass driver and a plasma lance beside her pulse laser
    And she buys a Wren Skiff at the shipyard
    Then a note says "You take the helm of your new Wren Skiff. Fittings that didn't fit were sold for 12,250 cr."
    And her Wren Skiff carries only the pulse laser
    And the yard has paid her 12,250 credits for the two guns, on top of the trade-in
