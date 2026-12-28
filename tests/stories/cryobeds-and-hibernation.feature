Feature: Cryobeds and hibernation
  A long crossing costs a captain twice: the crew draw pay in the gate, and they eat. Now an
  outfitter fits Cryobed Modules, and whoever sleeps through a crossing eats nothing. Wages
  are paid all the same, and those who were frozen wake a little sour. A module costs 1,500 cr,
  sells back for 750 cr, and holds 5 beds. It is no berth and takes no bay: it has nothing to
  do with Crew quarters, and a ship's berths are what they were.

  Room for them. The first 5 modules fit in the ship's own spaces. Each module after the 5th
  takes 5 units of the hold, so a ship may fit 5 modules and 1 more for every 5 units that her
  cargo and her contracted freight leave free. A Wren Skiff's hold is 20: with 12 crates aboard
  she fits 6, and her hold is then 15. A captain may now have a cargo pod removed, for 450 cr.
  The modules that no longer fit the smaller hold are sold with it, at 750 cr each, and no
  others; and while the cargo and freight aboard would not fit the smaller hold the pod stays,
  and the outfitter says "Unload cargo before removing a pod." Nothing is ever put off the ship
  to make room. A new hull comes with no modules, and the yard allows 750 cr in trade for each
  one on the old hull.

  Who sleeps. On a crossing, by gate or by hyperdrive, the beds are given out in this order,
  1 each, until they run out: the deckhands, then the officers from the lowest wage up, then
  the captain, and then the passengers. The beds are sized for large humanoids, and not every
  people fits one. Of the 26 peoples:
    - 9 are held by no cryobed. The Ossrek and the Gorrum, who are Heat-drinkers, are too hot;
      and the Oru, the Thalm, the Quiet, the Sulaan, the Tasseth, the Nereth, and the Baruun
      are too large, as is any people taller than 2.5 m or heavier than 1,000 kg. They are
      passed over, stay awake, and eat.
    - 2 need none. The Burrin and the Tirrim have the trait Hibernation, which is now one of
      the traits that do something: "They sleep through jumps without a bed or food and wake
      without losing morale."
    - 4 are cold peoples, the Vashti, the Ilsaru, the Lhum, and the Ulvaar, who take a cryobed
      for a bunk between crossings too. There they eat as anyone does, and while any of them
      has a bed a fed crew's morale settles 10 higher than its mark.
    - the other 11, Humans among them, sleep in one through a crossing and at no other time.
  A deckhand is of the people of the port that signs them on, and a party of passengers of the
  people of the port where their contract was signed. Deckhands who came with the hull, or with
  a career saved before this change, are of the captain's people; such a career loads with no
  modules and may fit them. The last deckhand signed on is the first to go.

  Food, pay, and morale. On a crossing only those awake eat: a day's food is one crate for
  every 4 of the crew and passengers awake, or part of 4. The captain is not counted, as she
  never was. A Galley, a deckhand, or a cook aboard makes a crate go as far for those awake as
  it does between crossings (8, 12, and 16: a-hand-in-the-galley.feature and
  a-cook-in-the-galley.feature), even when that deckhand or cook is the one asleep, having
  cooked ahead. The ration warning on entering a gate counts the same food. Wages are paid in
  full for every day, to those asleep as to those awake. While every deckhand, officer, and
  passenger sleeps, morale stays where it was until the ship arrives. On arrival morale changes
  once: 2 lower if anyone but the captain woke from a bed and is not of a cold people, 1 higher
  if anyone of a cold people slept in one, and 1 higher if the captain did. So a Human captain
  and her Human deckhand, both frozen, arrive with morale 1 lower than they left with, and
  those who hibernate arrive as they left.

  What she is shown. The outfitter lists the Cryobed Module with the number fitted and the
  most that fit, and beside "Remove pod" what the pod and the modules sold with it will pay.
  The console's crew page says of the next jump "Next jump: 5 of 5 cryobeds in use · 0
  hibernating · 1 ration a day.", adds "(including yours)" when the captain has a bed, and
  marks each officer Awake, Cryobed, or Hibernating. The summary on arrival gains a row,
  "Sleep", when anyone slept: "5 in cryobeds · 3 hibernating". The Encyclopedia Galactica's
  entry for a people she has met gains a field, "Cryobeds", with 1 of 4 sentences: "None will
  hold them: they are too hot." (or "too large."), "They need none: they hibernate through a
  jump.", "They sleep in one gladly, between jumps too.", or "They can sleep through a jump in
  one." The Cryobed Module has an entry of its own, among the rooms.

  The rules this story adds or changes. Each of rules 1 to 17 and 22 is the title of a unit test in
  tests/unit/cryo.test.js, which loads the game with part('port') and no page. Rules 18 to 20
  are the GUI's, so their unit tests are in tests/unit/gui-cryo.test.js, which loads the page.
  Rule 21 is the encyclopedia's, and its unit test is in tests/unit/encyclopedia.test.js.
    1. A Cryobed Module costs 1,500 cr and sells back for 750 cr, holds 5 beds, takes no bay,
       and adds no berth.                                                      (cryo.test.js)
    2. The first 5 Cryobed Modules take no cargo space and each one after takes 5 units of the
       hold, so a ship fits 5 and 1 more for every 5 units her cargo and freight leave free.
                                                                               (cryo.test.js)
    3. Removing a cargo pod pays 450 cr for the pod and 750 cr for each Cryobed Module that no
       longer fits, sells no other module, and is refused while the cargo and freight aboard
       would not fit the smaller hold.                                         (cryo.test.js)
    4. A new hull has 0 Cryobed Modules, and the yard allows 750 cr in trade for each one on
       the old hull.                                                           (cryo.test.js)
    5. On a crossing the beds go to deckhands first, then to officers from the lowest wage up,
       then to the captain, and then to passengers, 1 bed each until the beds run out.
                                                                               (cryo.test.js)
    6. No cryobed holds a people taller than 2.5 m or heavier than 1,000 kg, the Ossrek, or a
       Heat-drinker: those 9 peoples are passed over, stay awake, and eat.     (cryo.test.js)
    7. The Burrin and the Tirrim hibernate through a crossing: they take no bed, eat nothing,
       and wake with no change to morale.                                      (cryo.test.js)
    8. On a crossing a day's food is one crate for every 4 of the crew and passengers awake, or
       part of 4, and the captain is not counted.                              (cryo.test.js)
    9. With a Galley a crate feeds 8 of those awake on a crossing, 12 with a deckhand aboard,
       and 16 with a cook aboard, whether that deckhand or cook sleeps or not. (cryo.test.js)
    10. The ration warning on entering a gate counts only the food those awake will eat.
                                                                               (cryo.test.js)
    11. Wages are paid in full for every day of a crossing, to those asleep as to those awake.
                                                                               (cryo.test.js)
    12. While every deckhand, officer, and passenger sleeps, a crossing leaves morale where it
        was until the ship arrives.                                            (cryo.test.js)
    13. Waking changes morale once, on arrival: 2 lower if anyone but the captain woke from a
        bed and is not of a cold people, 1 higher if anyone of a cold people slept in one, and
        1 higher if the captain did.                                           (cryo.test.js)
    14. Between crossings only the 4 cold peoples sleep in the beds, the Vashti, the Ilsaru,
        the Lhum, and the Ulvaar, in the same order, and they eat as if awake. (cryo.test.js)
    15. While anyone of a cold people has a bed, a fed crew's morale settles 10 higher than its
        mark, between crossings and on one.                                    (cryo.test.js)
    16. A deckhand is of the people of the port that signs them on, a party of passengers of
        the people of the port where their contract was signed, and the last deckhand signed
        on is the first to go.                                                 (cryo.test.js)
    17. A career saved before cryobeds loads with 0 Cryobed Modules and its deckhands of the
        captain's people, and may fit modules and sign on deckhands of other peoples.
                                                                               (cryo.test.js)
    18. The console's crew page says of the next jump how many beds of how many are in use,
        whether the captain's is one, how many hibernate, and the rations a day, and marks
        each officer Awake, Cryobed, or Hibernating.                       (gui-cryo.test.js)
    19. The summary on arrival has a Sleep row, with how many slept in cryobeds and how many
        hibernated, only when at least 1 did.                              (gui-cryo.test.js)
    20. The outfitter shows the Cryobed Modules fitted and the most that fit, and says of a
        pod's removal how many modules are sold with it, or to unload cargo first.
                                                                           (gui-cryo.test.js)
    21. A met people's entry says whether a cryobed will hold them: none for the too hot and
        the too large, none needed for those who hibernate, gladly for the cold, and a jump's
        sleep for ordinary people.                                    (encyclopedia.test.js)
    22. A fall in morale on a crossing is laid to an empty galley only when those awake went
        short of food.                                                         (cryo.test.js)

  # ---------- the outfitter ----------

  Scenario: Five modules fit for nothing, and the sixth takes five units of the hold
    Given Ilse Varga, a new captain in galaxy 21
    And she has 20,000 credits and 12 crates of food staples
    When she looks over the modules at an outfitter
    Then the Cryobed Module is described as "Five beds sized for large humanoids. Sleepers eat nothing during jumps. Waking costs a little morale. Cold species and captains enjoy the beds. After five modules each takes 5 cargo."
    When she fits 5 Cryobed Modules at the outfitter
    Then her hold takes 20 units of cargo
    When she fits 1 Cryobed Module at the outfitter
    Then her ship has 6 Cryobed Modules, and she has 11,000 credits
    And her hold takes 15 units of cargo
    And the outfitter will fit no more Cryobed Modules
    When she has one Cryobed Module removed at an outfitter
    Then her ship has 5 Cryobed Modules, and she has 11,750 credits
    And her hold takes 20 units of cargo

  Scenario: A pod sold takes with it only the modules that no longer fit
    Given Ilse Varga, a new captain in galaxy 21
    And she has 50,000 credits, 1 cargo pod, and 12 crates of food staples
    When she fits 8 Cryobed Modules at the outfitter
    Then her hold takes 15 units of cargo
    And the outfitter offers "Remove pod (+1,950)" and says "Also sells 2 cryobed modules."
    When she has the cargo pod removed at an outfitter
    Then her ship has 6 Cryobed Modules, and she has 39,950 credits
    And her hold takes 15 units of cargo
    And she still carries 12 crates of food staples

  Scenario: A pod stays while the cargo would not fit without it
    Given Ilse Varga, a new captain in galaxy 21
    And she has 1 cargo pod and 21 crates of food staples
    When she looks over the modules at an outfitter
    Then the outfitter will not remove the pod, and says "Unload cargo before removing a pod."

  # ---------- a crossing asleep ----------

  Scenario: A frozen crew eats nothing, draws its pay, and wakes a little sour
    Given Ilse Varga, a new captain in galaxy 21
    And a Cryobed Module is fitted to her ship
    And she has 1 deckhand, no food in the hold, 2,000 credits, and a crew morale of 70
    And she has cast off from the capital
    When she jumps through the gate to the first neighbouring system
    Then she is not warned that the galley holds too few rations
    And the crew ate nothing on the crossing
    And her deckhand was paid 5 credits for each of those days
    And crew morale is 69
    And the summary of the crossing has a Sleep row, "2 in cryobeds · 0 hibernating"

  Scenario: The lowest paid sleep first, and some no bed will hold
    Given Ilse Varga, a new captain in galaxy 21
    And she takes command of an Atlas Freighter
    And a Cryobed Module is fitted to her ship
    And she has 4 deckhands
    And these officers have signed on
      | name            | people | role     |
      | Odile Marchetti | Human  | Engineer |
      | Great Slow Tide | Oru    | Gunner   |
      | Anders Holt     | Human  | Pilot    |
      | Nib             | Burrin | Gunner   |
      | Hrakk           | Gorrum | Gunner   |
    And she holds a contract to carry 2 Tirrim passengers
    And she holds a contract to carry 1 Human passenger
    And she has cast off from the capital
    Then the console's crew page says "Next jump: 5 of 5 cryobeds in use · 3 hibernating · 1 ration a day."
    And the console's crew page says "The lowest wages get beds first, then the captain, and then passengers."
    And the console's crew page shows her officers for the next jump as
      | Odile Marchetti | Awake       |
      | Great Slow Tide | Awake       |
      | Anders Holt     | Cryobed     |
      | Nib             | Hibernating |
      | Hrakk           | Awake       |

  Scenario: A cook asleep has cooked ahead for those awake
    Given Ilse Varga, a new captain in galaxy 21
    And she takes command of an Ironside Cruiser
    And a Galley is fitted to her ship
    And a Cryobed Module is fitted to her ship
    And she has 4 deckhands, 10 crates of food staples, 2,000 credits, and a crew morale of 50
    And a cook, Odile Marchetti, has signed on
    And she holds a contract to carry 14 passengers
    And she has cast off from the capital
    Then the console's crew page says "Next jump: 5 of 5 cryobeds in use · 0 hibernating · 1 ration a day."
    And the console's crew page shows her officers for the next jump as
      | Odile Marchetti | Cryobed |
    When a day passes
    Then the crew have eaten 2 crates of food staples

  # ---------- those who need no bed, and those who like one ----------

  Scenario: The Burrin sleep through a crossing with no bed at all
    Given Pell Arrowroot, a new Burrin captain in galaxy 21
    And she has 1 deckhand, no food in the hold, 2,000 credits, and a crew morale of 70
    And she has cast off from the capital
    When she jumps through the gate to the first neighbouring system
    Then she is not warned that the galley holds too few rations
    And the crew ate nothing on the crossing
    And her deckhand was paid 5 credits for each of those days
    And crew morale is 70
    And the summary of the crossing has a Sleep row, "0 in cryobeds · 2 hibernating"

  Scenario: A cold people bunk in the cryobeds between crossings, and are the happier for it
    Given Ysolde Frostmere, a new Lhum captain in galaxy 21
    And she has 1 deckhand, plenty of food, 5,000 credits, and a crew morale of 60
    When 30 days pass
    Then the console shows a morale of 60
    When a Cryobed Module is fitted to her ship
    And a day passes
    Then the crew have eaten 1 crate of food staples
    When 29 days pass
    Then the console shows a morale of 68

  # ---------- the encyclopedia ----------

  Scenario: The encyclopedia says whether a cryobed will hold a people
    Given Ilse Varga, a new captain in galaxy 21
    And she has met the Gorrum, the Oru, the Burrin, and the Lhum
    When she presses I and looks up the Gorrum
    Then the entry's Cryobeds field reads "None will hold them: they are too hot."
    When she looks up the Oru
    Then the entry's Cryobeds field reads "None will hold them: they are too large."
    When she looks up the Burrin
    Then the entry's Cryobeds field reads "They need none: they hibernate through a jump."
    When she looks up the Lhum
    Then the entry's Cryobeds field reads "They sleep in one gladly, between jumps too."
    When she looks up Humans
    Then the entry's Cryobeds field reads "They can sleep through a jump in one."
    When she looks up Hibernation
    Then the entry says "They sleep through jumps without a bed or food and wake without losing morale."

  # ---------- the rules ----------

  Scenario: The rules of cryobeds and hibernation, each with a test named for it
    When the unit tests in tests/unit/cryo.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A Cryobed Module costs 1,500 cr and sells back for 750 cr, holds 5 beds, takes no bay, and adds no berth |
      | The first 5 Cryobed Modules take no cargo space and each one after takes 5 units of the hold, so a ship fits 5 and 1 more for every 5 units her cargo and freight leave free |
      | Removing a cargo pod pays 450 cr for the pod and 750 cr for each Cryobed Module that no longer fits, sells no other module, and is refused while the cargo and freight aboard would not fit the smaller hold |
      | A new hull has 0 Cryobed Modules, and the yard allows 750 cr in trade for each one on the old hull |
      | On a crossing the beds go to deckhands first, then to officers from the lowest wage up, then to the captain, and then to passengers, 1 bed each until the beds run out |
      | No cryobed holds a people taller than 2.5 m or heavier than 1,000 kg, the Ossrek, or a Heat-drinker: those 9 peoples are passed over, stay awake, and eat |
      | The Burrin and the Tirrim hibernate through a crossing: they take no bed, eat nothing, and wake with no change to morale |
      | On a crossing a day's food is one crate for every 4 of the crew and passengers awake, or part of 4, and the captain is not counted |
      | With a Galley a crate feeds 8 of those awake on a crossing, 12 with a deckhand aboard, and 16 with a cook aboard, whether that deckhand or cook sleeps or not |
      | The ration warning on entering a gate counts only the food those awake will eat |
      | Wages are paid in full for every day of a crossing, to those asleep as to those awake |
      | While every deckhand, officer, and passenger sleeps, a crossing leaves morale where it was until the ship arrives |
      | Waking changes morale once, on arrival: 2 lower if anyone but the captain woke from a bed and is not of a cold people, 1 higher if anyone of a cold people slept in one, and 1 higher if the captain did |
      | Between crossings only the 4 cold peoples sleep in the beds, the Vashti, the Ilsaru, the Lhum, and the Ulvaar, in the same order, and they eat as if awake |
      | While anyone of a cold people has a bed, a fed crew's morale settles 10 higher than its mark, between crossings and on one |
      | A deckhand is of the people of the port that signs them on, a party of passengers of the people of the port where their contract was signed, and the last deckhand signed on is the first to go |
      | A career saved before cryobeds loads with 0 Cryobed Modules and its deckhands of the captain's people, and may fit modules and sign on deckhands of other peoples |
      | A fall in morale on a crossing is laid to an empty galley only when those awake went short of food |

  Scenario: What the screens say of cryobeds, each with a test named for it
    When the unit tests in tests/unit/gui-cryo.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | The console's crew page says of the next jump how many beds of how many are in use, whether the captain's is one, how many hibernate, and the rations a day, and marks each officer Awake, Cryobed, or Hibernating |
      | The summary on arrival has a Sleep row, with how many slept in cryobeds and how many hibernated, only when at least 1 did |
      | The outfitter shows the Cryobed Modules fitted and the most that fit, and says of a pod's removal how many modules are sold with it, or to unload cargo first |
