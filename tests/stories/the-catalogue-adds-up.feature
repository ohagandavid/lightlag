Feature: The catalogue adds up
  Every ship, item, celestial object, crew role, people, economy, and news event is a row in
  one of the tables in js/catalog. Until now the tests asked only that each row had an id and
  a name, so a price typed with a slip of the finger, or a hull built by a yard nobody has
  heard of, would reach the game unnoticed. These stories read the tables on their own, with
  no game running: every figure is a sensible number, every price is a whole number of
  credits, sizes and classes run in order, and wherever one table names a row of another,
  that row is there. A slip fails the test run, naming the row and what is wrong with it.

  Reading the tables this way found one slip already. Gas giants were missing from the table
  of what an expedition brings back, so a party sent into one came home with raw ore from a
  world with no surface. It now brings back rare isotopes and water ice, as it does from an
  ice giant. Nothing else about how the game plays changes.

  Scenario: The catalogue as it stands passes every check
    Given the toolbox and the catalogue, with nothing else and no page
    When the catalogue is checked
    Then nothing is complained of
    And every table in js/catalog has been read

  Scenario: Every figure is a sensible number
    Given the toolbox and the catalogue, with nothing else and no page
    Then every figure in every table is a real number, never missing, text, or infinite
    And none is below zero, but for the points of a hull's outline, a galaxy's metal content, and a people's opening standing
    And every share and chance lies between 0 and 1: the mutiny rider's share of a hull's price, a difficulty's deductible and sell ratio, a star class's welcome to life, a people's temper, and a hull's engine mounts
    And every colour is a # and six hex digits, which every browser draws

  Scenario: Every price is a whole number of credits
    Given the toolbox and the catalogue, with nothing else and no page
    Then every price, base price, signing fee, and daily wage is a whole number of credits above zero
    And so is every dish and drink on a people's menu
    And every rent custom is a whole number of credits, or nothing at all
    And every price worked out from them is a whole number of credits above zero: each upgrade at each of its five levels, each engine on each hull with a mount for it, and each kind of missile in each size
    And an upgrade costs more at each level than at the level before

  Scenario: Every hull's figures hang together
    Given the toolbox and the catalogue, with nothing else and no page
    Then every hull for sale has berths for at least its minimum crew, a weapon mount, a facility bay, a hold, and an environment rating of 1, 2, or 3
    And every hangar craft is a hull of the size class it is named for
    And every hull's magazine holds at least one full salvo, of a missile size that at least one warhead fits
    And every capital ship has a mass, reactor power of its own, a hangar with craft in it, built-in works, and a figure for its gate cradle, if only none
    And cruiser, fleet carrier, and worldship each cost more, weigh more, carry more, and handle more slowly than the class before
    And no capital ship costs less than a hull that is not one

  Scenario: Guns, missiles, and warheads hang together
    Given the toolbox and the catalogue, with nothing else and no page
    Then every gun does damage, and has a rate of fire, a shot speed, and a range above zero
    And missiles run light, medium, heavy: each hits harder, takes more hits to bring down, bursts wider, costs more, and flies slower than the size before
    And warheads run conventional, nuclear, antimatter: each multiplies damage and price more than the one before, and needs a missile at least as large

  Scenario: Stars, worlds, and gates hang together
    Given the toolbox and the catalogue, with nothing else and no page
    Then every star class has a size and a mass above zero, and a count of planets that runs from a low number to one no lower
    And at least one star class turns up in an old galaxy, and at least one in a young one
    And round a black hole and round a neutron star, the deep well lies inside the space swept clear, the first worlds lie outside that, and the nearest gate stands outside them all
    And gates run standard, heavy, great: each ring is wider than the one before
    And every gate kit fits the gate cradle of at least one hull
    And no kind of place is both a settlement and a structure

  Scenario: Crews and peoples hang together
    Given the toolbox and the catalogue, with nothing else and no page
    Then every role's signing fee is more than its day's wage, and nobody is cheaper to sign or to pay than a deckhand
    And a crew calms down at a higher morale than the one at which it turns on its captain
    And every people has a name, a colour, a few words about them, and a greeting
    And every people with a rule of etiquette has the words for it: the rule, what they say when it is broken, and what they say when they let it pass

  Scenario: Wherever one table names a row of another, the row is there
    Given the toolbox and the catalogue, with nothing else and no page
    Then every name one table uses for another's row is found there, and these are all of them
      | in                     | every                         | is one of                 |
      | hulls for sale         | builder                       | the builders              |
      | hulls, sold and wild   | outline                       | the hull outlines         |
      | engine mounts          | hull                          | the hulls for sale        |
      | capital ships          | hangar craft                  | the hangar craft          |
      | capital ships          | built-in work                 | the capital works         |
      | hangar craft           | hull                          | the hulls for sale        |
      | economies              | good made or wanted           | the trade goods           |
      | the crew's rations     | good                          | the trade goods           |
      | news events            | good whose price moves        | the trade goods           |
      | asteroid kinds         | good a rock breaks up into    | the trade goods           |
      | expedition finds       | world                         | the planet kinds          |
      | expedition finds       | good                          | the trade goods           |
      | warheads               | smallest missile              | the missile sizes         |
      | the magazine's order   | warhead                       | the warheads              |
      | engines                | mount                         | a hull's engine mounts    |
      | gate kits              | ring                          | the gate sizes            |
      | gravity wells          | star                          | the star classes          |
      | welcomes to life       | star                          | the star classes          |
      | planet kinds           | hazard                        | the hazard scale          |
      | peoples                | builder sold for              | the builders              |
      | peoples                | favourite good                | the trade goods           |
      | peoples                | home world                    | the planet kinds          |
      | peoples                | rule of etiquette             | the rules of etiquette    |
      | invented peoples       | home world                    | the planet kinds          |
      | invented peoples       | favourite good                | the trade goods           |
      | invented peoples       | hull                          | the hulls for sale        |
      | empires                | people                        | the peoples               |
      | empires                | law and morals                | the alignments            |
      | rent customs           | people                        | the peoples               |
      | roving organisations   | kind                          | the kinds of organisation |
      | roving organisations   | law and morals                | the alignments            |
      | the creator's defaults | galaxy type, age, and setting | the choices it offers     |

  Scenario: Nothing in the catalogue is left hanging
    Given the toolbox and the catalogue, with nothing else and no page
    Then every hull for sale has a row of engine mounts, even when it has none to fit
    And every builder builds at least one hull, and at least one people sells for it
    And every hull outline is flown by some hull
    And every built-in work is built into some capital ship
    And every star class has its welcome to life
    And every kind of world has something for an expedition to bring back
    And every warhead is in the magazine's order twice, guided and unguided
    And every missile size and every hangar class has its place in its running order
    And every empire has its people, its law, and its morals
    And every pairing of law and morals has names for a government, and every moral has names for an empire

  Scenario: Drones sent into a gas giant bring back what a gas giant has
    Given Ilse Varga, a new captain in galaxy 21
    And she flies an Ironside Cruiser with a Drone factory
    And she has cast off from the capital
    And an uninhabited gas giant lies within eight jumps
    When she flies there and lands
    And she sends the drones down
    Then they bring back rare isotopes and water ice, and no raw ore

  Scenario Outline: A slip in the catalogue fails the run, and is named
    Given the toolbox and the catalogue, with nothing else and no page
    And a copy of the catalogue in which <slip>
    When the catalogue is checked
    Then the check fails with: <complaint>

    Examples:
      | slip                                                             | complaint                                                                   |
      | the Kestrel Interceptor has no price                             | HULLS.kestrel.price is missing                                              |
      | the Pulse Laser costs 3,000.50 credits                           | WEAPONS.pulse.price is 3000.5, not a whole number of credits above zero     |
      | the Atlas Freighter's top speed is -270                          | HULLS.atlas.vmax is -270, below zero                                        |
      | the Gunner's wage is the text "14"                               | ROLES.gunner.wage is "14", not a number                                     |
      | the Yellow dwarf's colour is "#ffd27"                            | STARCLASS.G.c is "#ffd27", not a colour                                     |
      | the Pelican Hauler's builder is "halvorsn"                       | HULLS.pelican.corp names "halvorsn", which is not one of the builders       |
      | the Kestrel Interceptor's engine mounts are filed under "kestrl" | ENGINES names "kestrl", which is not one of the hulls for sale              |
      | mining economies make "ores"                                     | ECON.mining.prod names "ores", which is not one of the trade goods          |
      | a crop blight moves the price of "fod"                           | EVT.famine.goods names "fod", which is not one of the trade goods           |
      | the Kesh sell hulls for "brod"                                   | SP.kesh.corps names "brod", which is not one of the builders                |
      | the Nuclear warhead needs a "big" missile                        | WARHEAD.nuke.min names "big", which is not one of the missile sizes         |
      | the Ironside Cruiser costs 65,000 credits                        | HULLS.ironside.price is 65000, no more than HULLS.pathfinder.price (165000) |
      | a Heavy missile does 22 damage                                   | MSIZE.heavy.dmg is 22, no more than MSIZE.medium.dmg (90)                   |
      | gas giants are left out of the expedition finds                  | EXPO has no row for "gas", one of the planet kinds                          |
