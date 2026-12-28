Feature: Quarters for everyone
  A port used to have one interior, its builders'. The overview of a Thalm-built station read
  "Interior: Flooded corridors, 4 atm brine · Hostile (2)" beside "Who lives here", which said
  that most of the people living there were Human; and a Human captain in her first ship, whose
  crew can stand hazard 1, was held to a cargo tether outside a port full of her own people.
  Within eight jumps of the start, for a Human captain in a Wren Skiff, that was so at 23 ports
  in galaxy 21, at 49 in galaxy 424242, and at 117 in galaxy 7. In galaxy 21, Belan Meniscus is
  Lhum-built, methane lakes at -170°C, and 90% Human.

  Now every people who live at a port have quarters there, kept as they need them, beside the
  builders' halls. Nobody lives in an environment that would kill them, the overview says so,
  and a captain goes aboard wherever her own people live, or wherever any quarters are ones her
  crew can stand. A port where no quarters suit her is still a cargo tether, or a job for a
  capital ship's drones: hostile habitats stay part of the game.

  Quarters:
    - the builders' halls are the port's interior as it is today, with the hazard the port has
      today: the builders' habitat at a station, a city, a colony, a cylinder, a carrier, a
      reef, an ice-hold, an Ember Hall, or a claim beacon, and never past Suit needed (1) at
      an outpost in an asteroid belt;
    - every other people living there have quarters at their own habitat's hazard, in their own
      habitat's words: Humans in "Shirt-sleeve habitat", Safe (0); the Kesh in "Hot,
      ammonia-humid hive tunnels", Suit needed (1); the Thalm in "Flooded corridors, 4 atm
      brine", Hostile (2);
    - "living there" is what "Who lives here" says: the port's own count, or, at a port with no
      count of its own (an outpost, a carrier, a capital's cylinder, some moon colonies), the
      peoples of its system. A port nobody has counted has its builders' halls and nothing else;
    - a concourse is the exception: one shirt-sleeve ring built for visitors, Safe (0), with the
      native habitat beyond its viewports. It has one interior, as today, and no quarters;
    - builders who do not live at their port keep their halls there.

  What the overview says. The Interior row lists each of the port's quarters on a line of its
  own, in the order of "Who lives here": the people's name, the habitat, and the hazard, with
  the builders marked, and listed last where they do not live there:
      Humans: Shirt-sleeve habitat · Safe (0)
      Thalm (builders): Flooded corridors, 4 atm brine · Hostile (2)
      Nereth: Black oceans under the ice · Severe (3)
  A port with one interior (only the builders live there, nobody is counted, or it is a
  concourse) reads as it does today, one line with no name. The entries of "Who lives here"
  are unchanged: the heading, the share, and the descriptor, as who-lives-here.feature has them.

  Who goes aboard. A captain goes aboard, with every tab the port has and no tether:
    - at any port her own people built or live at, whatever her ship's tolerance (this widens
      rule 21 of galactic-species.feature, which spoke only of ports her people built);
    - at any port whose mildest quarters, the builders' halls among them, are within her ship's
      environment tolerance. A Wren Skiff's tolerance is 1: it boards a Chelth-built station,
      Severe (3), where the Kiriit live, Safe (0), though no Human does.
  The tolerance is the ship's, measured from a shirt-sleeve crew, whoever the captain is, as
  galactic-species.feature has it: a Thalm captain in a Wren Skiff goes aboard a Sessari-built
  port, Hostile (2), where the Thalm live, and where Humans live, and is tethered where only
  the Sessari do.

  Where no quarters suit her and her people do not live there, the port is as a harsh port is
  today, measured against its mildest quarters: a cargo tether, with the overview and the
  market alone, buying at 118% and selling at 82% of the port's prices, no customs search, and
  no waking there after a lost ship; or, in a capital ship with drones aboard, the drones go in
  and every tab is open. Those numbers are today's, and their tests stand.

  Going aboard through quarters is going aboard: the port's ordinary prices, the cantina, the
  contract board, the shipyard and the outfitter where the port has them, services, customs at
  a lawful port, and a berth to wake at. The market itself does not change: a port's prices,
  its economy, its rent, and its builders' shipyard are what they were, and only the tether's
  18% goes, at the ports she can now board.

  What the captain is told on arrival, among the port's notes:
    - where the builders' halls suit her crew, or she is one of the builders: nothing, as today;
    - where she goes aboard through other quarters: "The halls here (Flooded corridors, 4 atm
      brine) would kill your crew. You go aboard through the Human quarters: Shirt-sleeve
      habitat." The quarters are her own people's if they live there, and the note then ends
      "through the Thalm quarters, your own people's: Flooded corridors, 4 atm brine."
      Otherwise they are those of the first people in the order of "Who lives here" whose
      quarters her crew can stand. A people is named before "quarters" as the game names it
      before a noun: Human, Kesh, Thalm, Freeholder;
    - on a tether or by drone at a port with one interior: today's two notes, word for word;
    - on a tether or by drone at a port with several quarters: the same two notes, opening
      "The mildest quarters here" in place of "Interior conditions here", and naming the
      mildest quarters and their hazard: "The mildest quarters here (Chlorine fog and acid
      rain) exceed your environment tolerance (1 of 3 needed). You can only trade through a
      cargo tether, at worse prices." Of two equally mild, the first in the order of "Who
      lives here" is named.

  How many ports this opens. Within eight jumps of the start, for a Human captain in a Wren
  Skiff, the ports that dock, those that hold her to a tether today, and those that still will:
      galaxy 21:      769 dock, 280 tether today, 194 after (36% of ports, then 25%)
      galaxy 424242:  904 dock, 375 tether today, 257 after (41%, then 28%)
      galaxy 7:     2,369 dock, 801 tether today, 413 after (34%, then 17%)
  Had only her own people's quarters counted, 257, 326, and 684 would still tether. What stays
  closed to her is what should: reefs in the clouds, cities and colonies of peoples at home in
  acid, methane, or magma, and stations where only such peoples live.

  Nothing else changes. Who builds a port, who lives there, the shares, the hazard stored for
  each port, the names, and the start of a career are as they were: no galaxy is generated
  differently from its seed. Worlds without a settlement, landing parties, and expeditions keep
  their hazards and their rules. The Quiet still receive nobody.

  The rules this story adds or changes. Each becomes the title of a unit test, loading only the
  folder named:
    1. Every people living at a port have quarters there at their own habitat's hazard, in their
       own habitat's words: Humans at Safe (0), the Kesh at Suit needed (1), and the Thalm at
       Hostile (2). (js/system)
    2. The builders' halls keep the hazard the port has today, wherever it was set apart: the
       halls of an outpost in an asteroid belt are never past Suit needed (1). (js/system)
    3. A port with no count of its own has quarters for each people of its system, and a port
       nobody has counted has its builders' halls alone. (js/system)
    4. A concourse has 1 interior, a shirt-sleeve ring at Safe (0), and no quarters beside it,
       whoever lives in its system. (js/system)
    5. The Interior row lists each of a port's quarters on 1 line, in the order of "Who lives
       here", with the builders marked "builders" and listed last where they do not live there;
       a port with 1 interior reads as before, with no name. (js/system)
    6. A captain goes aboard any port her own people built or live at, whatever her ship's
       environment tolerance. (js/port)
    7. A captain goes aboard any port whose mildest quarters are within her ship's environment
       tolerance: a tolerance of 1 boards a port with halls at Severe (3) where a people of
       Safe (0) or Suit needed (1) live. (js/port)
    8. Where no quarters are within her ship's tolerance and her people neither built the port
       nor live there, a captain is held to a cargo tether, or her drones go in, as at a harsh
       port before. (js/port)
    9. A captain who goes aboard through any quarters has every tab the port has and its
       ordinary prices, with none of the tether's 18%, and may be searched by customs and wake
       there. (js/port)
    10. A captain who goes aboard where the builders' halls are past her ship's tolerance is
        told so in 1 note, which names the halls and the quarters she goes through: her own
        people's first, and otherwise those of the largest people whose quarters her crew can
        stand. (js/port)
    11. The tether's note and the drones' note name the mildest quarters and the tolerance they
        need, and at a port with 1 interior they read word for word as before. (js/port)

  Stories, tests, and screens that change with this one, and how:
    - galactic-species: rule 21 is widened by rule 6 here. Its unit test ("A captain is never
      held to a cargo tether at a port of her own species", tests/unit/
      galactic-species-traits.test.js) then berths a Human captain at the same port and expects
      a tether: it must take a port where no quarters suit a Human crew, since Humans or
      another mild people may live at a homeworld's port. Its scenario's last step ("though a
      Thalm port is too harsh for a Human captain's crew") counts ports by their stored hazard,
      and stands.
    - strange-new-worlds ("Some habitats can only be traded with through a cargo tether"), and
      the-small-print ("Customs cannot search a ship that trades through a tether"): their
      searches take the first port whose stored hazard is past the crew (tests/stories/steps/
      worlds.js and small-print.js). In galaxy 21 that is now Belan Meniscus, which she boards.
      The scenarios stand as written; their searches must ask that no quarters suit her.
    - capital-modules ("Drones visit a habitat too harsh for the crew"): the same, in
      tests/stories/steps/modules.js: the station must be one where no quarters suit, or the
      crew walk in and no drone is needed. The step in modules.js and the one in refits.js that
      fit a Drone factory before docking at "a port too harsh" judge by the stored hazard too;
      they should judge as the game now does.
    - refits-and-shore-leave: stands as written. Its ports are found by people or by economy,
      within the stored hazard, which is still enough to board.
    - cold-company: stands as written. Only the cold-loving people live in an ice-hold, so it
      has one interior: a Wren Skiff is greeted through a tether as today.
    - who-lives-here, white-dwarfs, loose-ends, and haul's searches ask for a stored hazard
      within the crew's tolerance: such a port is still boarded, so they stand, though they
      now pass over ports she could board through quarters.
    - who-lives-here said "its interior, its hazard" are as they were: the hazard stored is,
      and the Interior row now has a line for each quarters.
    - screens: "Docked at the capital" (@overview) and "Five peoples at one port" (@peoples)
      change in the Interior row alone, wherever more than the builders live at the port shown.
      "Docked on a phone" (@gamepad-dock) shows the market, and does not change. "Trading
      through a cargo tether" (@tether) should not change: in galaxy 424242 it finds the
      Fog-Counting-House of Erequ, where only the Chelth live. "The cold aliens of a rogue
      planet" (@icehold) does not change. A new screen, @quarters, is added.

  Background:
    Given Noor Halloran, a new captain in galaxy 424242
    And she has plenty of food
    And she has cast off from the capital

  # ---------- what David found ----------

  Scenario: Humans at a Thalm port live in air, and a Human captain goes aboard
    Given a port built by the Thalm where Humans live lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks
    Then she is aboard, and not on a cargo tether
    And she has every tab the port has
    And the Interior row has a line for each people living there, in the order of "Who lives here"
    And the Humans' line reads "Humans: Shirt-sleeve habitat · Safe (0)"
    And the builders' line reads "Thalm (builders): Flooded corridors, 4 atm brine · Hostile (2)"
    And she is told "The halls here (Flooded corridors, 4 atm brine) would kill your crew. You go aboard through the Human quarters: Shirt-sleeve habitat."

  Scenario: The market there is the port's own, without the tether's 18%
    Given a port built by the Thalm where Humans live lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks
    And she opens the market tab
    Then every good is bought and sold at the port's ordinary prices
    And she can visit the cantina

  # ---------- quarters her crew can stand ----------

  Scenario: No Humans, but quarters a shirt-sleeve crew can stand
    Given a port with halls too harsh for her crew, where no Humans live but another people's quarters are within her tolerance, lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks
    Then she is aboard, and not on a cargo tether
    And she is told she goes aboard through the quarters of the largest people whose quarters her crew can stand

  Scenario: A port where no quarters suit is still a tether
    Given a port where several peoples live, none in quarters a shirt-sleeve crew can stand, lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks
    Then she can only trade through a cargo tether
    And there is no cantina to visit
    And the Interior row has a line for each people living there, in the order of "Who lives here"
    And she is told the mildest quarters here exceed her environment tolerance, and what tolerance they need

  Scenario: A port of one people reads as it always did
    Given a settlement too harsh for Noor's crew lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks
    Then she can only trade through a cargo tether
    And the Interior row is one line, the builders' habitat and its hazard, with no name
    And she is told "Interior conditions here" exceed her environment tolerance, as before

  Scenario: A better suit opens more doors
    Given she flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And a port where several peoples live, none in quarters a shirt-sleeve crew can stand, lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks
    Then she is aboard, and not on a cargo tether
    And she is told nothing about its interior

  Scenario: Drones go in where no quarters suit
    Given she flies an Ironside Cruiser with a Drone factory
    And a port where several peoples live, none in quarters an Ironside Cruiser's crew can stand, lies within eight jumps
    When she flies there and docks
    Then she trades at full prices, with no cargo tether, because the drones carry the cargo
    And she is told the mildest quarters here would kill her crew

  # ---------- ports that speak for their system, or for nobody ----------

  Scenario: An outpost has quarters for each people of its system
    Given an outpost in a system where Humans and a people of a harsher habitat live lies within eight jumps
    When she flies there and docks
    Then the Interior row has a line for each people of its system, in the order of "Who lives here"
    And the builders' halls are no harsher than "Suit needed (1)"
    And every other people's quarters are at its own habitat's hazard

  Scenario: A carrier built by a harsh people, in a system where Humans live
    Given a carrier with halls too harsh for her crew, in a system where Humans live, lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks
    Then she is aboard, and not on a cargo tether

  Scenario: A concourse is one shirt-sleeve ring
    Given a concourse in a system where several peoples live lies within eight jumps
    When she flies there and docks
    Then she is aboard, and not on a cargo tether
    And the Interior row is one line, "Shirt-sleeve concourse · Safe (0)"
    And she is told nothing about its interior

  Scenario: A port nobody has counted has its builders' halls alone
    Given a claim station in a system where nobody is counted lies within eight jumps
    When she flies there and docks
    Then the Interior row is one line, the builders' habitat and its hazard, with no name

  Scenario: Under the ice, only the cold-loving people
    Given a rogue planet with a cold-loving people lies within twelve jumps
    And she carries 1 transit ward
    When Noor travels there gate by gate in her Wren Skiff and docks
    Then she can only trade through a cargo tether
    And the Interior row is one line, the builders' habitat and its hazard, with no name
    And the cold aliens greet her

  # ---------- captains of other peoples ----------

  Scenario: A Thalm captain goes aboard wherever the Thalm live
    Given Sunniva Arkwright, a new Thalm captain in galaxy 424242
    And she has plenty of food
    And a port built by another people, with halls and Thalm quarters past her ship's tolerance, lies within twelve jumps
    When she flies there and docks
    Then she is aboard, and not on a cargo tether
    And she is told she goes aboard through "the Thalm quarters, your own people's: Flooded corridors, 4 atm brine."

  Scenario: A Thalm captain's ship is still measured from a shirt-sleeve crew
    Given Sunniva Arkwright, a new Thalm captain in galaxy 424242
    And she has plenty of food
    And a port of hazard 2 or more where neither the Thalm nor any people of a milder habitat live lies within twelve jumps
    When she flies there and docks
    Then she can only trade through a cargo tether

  Scenario: A Human captain and a Thalm captain at the same port
    Given a port built by the Thalm where only the Thalm and peoples of harsher habitats live lies within twelve jumps
    When a Human captain in a Wren Skiff asks it for a berth
    Then she is held to a cargo tether
    When a Thalm captain in a Wren Skiff asks it for a berth
    Then she goes aboard, and is told nothing about its interior

  # ---------- the neighbourhood ----------

  Scenario: Nobody lives where they could not
    When every port within eight jumps of the start is counted
    Then each people living at each port has quarters at its own habitat's hazard, or is the builder in the port's halls
    And every concourse has one interior, at "Safe (0)"
    And no Human captain in a Wren Skiff is held to a tether at a port where Humans live
    And she is still held to a tether at more than a fifth of the ports that dock

  Scenario: The galaxy is the one it was
    When every port within eight jumps of the start is counted
    Then each port's builders, its count, its shares, and its stored hazard are what the seed gave before
    And a new career in galaxies 21, 424242, and 7 starts at the port it started at before
