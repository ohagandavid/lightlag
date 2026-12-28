Feature: Rules checked one at a time
  Combat damage, missiles and flak, mutiny, the hyperdrive, and contracts each have unit tests of
  their own in tests/unit: one small test for each rule, named for the rule and holding its
  numbers. Each test plays its rule directly, with no page and no career round it: the contract
  board with only the folders up to js/society loaded, everything else with those up to
  js/flight. So a wrong number fails the test named for its rule at once, instead of surfacing
  days into a captain's story. The stories of whole careers stay as they are. One rule changes,
  because its test found it broken: a board that had a contract taken used to offer the same work
  again under the next number, and drop its last contract instead. Now the contract taken leaves
  the board, and the others stay as they were.

  Scenario: Combat damage, shot by shot
    When the unit tests in tests/unit/rules-combat.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A shield takes the shot first, at the weapon's rate against shields: an Ion Scrambler's 13 takes 28.6 from the shield and nothing from the armour |
      | What the shield cannot stop goes on to the armour, at the weapon's rate against armour: a Mass Driver's 17 on a shield of 6 takes 9.8 from the armour |
      | The captain's own ship takes 60% of a hit on Easy, all of it on Medium, and 140% on Hard |
      | A hit from another ship switches the autopilot off |
      | A ship whose armour reaches nothing is destroyed, and the captain's own is lost with a hull breach |
      | Firing on a peaceful ship costs 4 standing and turns it hostile, with every ship of its organisation within 2,200 m |
      | A stray shot at a peaceful ship that was not the target is let off once with a warning, for 1 standing: 15 times in 100, and 30 with a Translator Matrix |
      | A beast shot at turns on the captain for 40 seconds, and shooting beasts or raiders costs no standing |
      | A ship hit by another ship holds a grudge against it |
      | Destroying a raider earns 0.6 standing with each local government and every organisation there that is not evil, and a bounty of 120 to 380 cr from a ruling polity that is neither evil nor founded by a people with Closed ports |
      | Destroying any other crewed ship costs 12 standing with its organisation, and earns 3 with every polity at war with it |
      | The last raider of a bounty contract completes the contract |
      | A wreck spills 2 to 5 lots of cargo from a trader, 1 to 3 from a beast, and up to 3 from any other ship |
      | A shot leaves at the weapon's speed added to the ship's own and flies for its range; it does the weapon's damage, 12% more for each gunner up to four, 110% from a patrol, and 80% from any other ship |
      | A broken rock gives one unit of its ore for every 12 m of its radius, 0.6 of that from rich and crystal rock, and a rock with a radius over 22 m splits in two |
      | An escort destroyed comes off the hangar's count |

  Scenario: Missiles and flak, from the launcher to the blast
    When the unit tests in tests/unit/rules-missiles.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A missile leaves the nose at its size's speed added to the launcher's own, 620 m/s light, 520 medium, and 420 heavy, with 5 seconds of fuel |
      | A missile does its size's damage of 35, 90, or 220, times 4 with a nuclear warhead and 10 with antimatter; a nuclear blast reaches 250, 340, or 450 m, and an antimatter one twice that |
      | A salvo fires one missile from each tube, or as many as the magazine still holds, 0.25, 0.35, or 0.5 seconds apart by size, and the launcher is ready 1.5, 2, or 3 seconds after the last |
      | Nothing fires from an empty magazine, in port, while the hyperdrive spools, or before the launcher is ready |
      | A salvo of a kind that has run out uses the next kind aboard, and B steps through the kinds aboard in order |
      | A guided missile makes three course corrections and no more, each of at most 0.6 seconds at 3.5 radians a second, and an unguided missile makes none |
      | A guided missile steers for where a moving target will be, not where it is |
      | A missile strikes the first ship within 1.3 times that ship's size plus 6 m; a guided missile with a living target strikes only that ship, and no missile strikes its own launcher |
      | A conventional warhead arms 60 m from where it was launched and a nuclear or antimatter one 300 m; before that it breaks up and hurts nobody |
      | A blast does its full damage to the ship it strikes, and to every other ship inside it, the launcher included, all of it at the centre down to 30% at the edge |
      | A light missile is shot down by 1 hit, a medium by 3, and a heavy by 8, and a missile shot down does no damage |
      | A shot from the captain or an escort that meets someone else's missile, within 8, 12, or 16 m by size, is spent on it; nobody else's shots stop missiles |
      | A missile out of fuel burns out without detonating |
      | The missile works builds one heavy guided conventional missile every 20 seconds from 2 Refined Metals and 1 Machinery, until the magazine is full, and says so once when it has not the materials |
      | A raider with a launcher fires a guided conventional missile at a target 220 to 1,100 m away and within 0.6 radians of its nose, then waits 5 to 8 seconds |
      | Seeker Missiles fire a light guided conventional missile with the weapon's own damage, speed, and range |
      | A flak turret fires at the nearest missile threatening its ship within 450 m, once every 0.15 seconds; on the captain's ship each burst takes 3 power, and with less the turret holds fire |
      | A flak burst hits 9 times in 10 within 300 m and 7 in 10 beyond, and a hit hurts every threatening missile within 30 m of the one aimed at |
      | Flak leaves alone its own ship's missiles and the missiles of ships that mean it no harm, unless one is aimed at it |

  Scenario: Mutiny, day by day
    When the unit tests in tests/unit/rules-mutiny.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A day with morale under 10 adds a day of grumbling, a day at 25 or more ends it, and a day in between does neither |
      | A captain with no crew is never grumbled about |
      | The first day brings word that the crew are muttering, and the second that the ringleaders have stopped hiding it |
      | On the third day marines from a manned barracks put the mutiny down: the grumbling ends and morale stands at 25 |
      | After three days of grumbling the crew take the ship at the next moment of flight, but not while the hyperdrive spools |
      | The captain is put over the side in an escape pod, pushed out abeam at 40 m/s, and the ship is lost with its autopilot and hyperdrive off |
      | The mutineers keep the hull's armour and shields as they stood, and make for the gate farthest from where they took the ship |
      | The loss goes in the captain's log, with the hull and the system |
      | A day's food is one crate for every four of the crew and passengers, or part of four, and one for every eight with a Galley and no deckhand or cook to work it |
      | A day without food costs 6 morale and a day without wages 8; a fed crew's morale closes 6% of its distance to 60 each day, or to 80 with a Galley |

  Scenario: The hyperdrive, from the target to the crossing
    When the unit tests in tests/unit/rules-hyperdrive.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A hyperdrive target can be any system but the one the ship is in, and a ship that is no capital ship is told it has no hyperdrive |
      | The hyperdrive starts only on a capital ship with a target, and not while it spools, during a crossing, or after the ship is lost |
      | Starting the hyperdrive drops the shields to nothing, switches the autopilot off, lets go of the helm, and calls the escorts home |
      | The spool takes 2 seconds, with the shields held at nothing and the engines idle |
      | The ship is brought round to face the jump within 1.8 seconds, however slowly its helm turns |
      | Swinging round during the spool wrenches the hull: 8% of full armour for an about-face, in proportion for less, and nothing for a turn under 0.3 radians |
      | A wrench that takes the armour to nothing loses the ship instead of jumping |
      | Escorts still outside at the jump are left behind and come off the hangar's count |
      | The crossing takes 10 days a light-year, to the nearest day and never less than one, and the target is cleared |
      | A capital ship with no escorts out launches its whole hangar when a hostile ship comes within 1,600 m, and calls them home after 6 quiet seconds |
      | An Ironside launches two Kestrel escorts, a Concord four Sclerite escorts, and a Wayfarer six Atlas gunships, the gunships with Plasma Lances and the rest with Pulse Lasers |
      | A recalled escort is taken back aboard once it is within 160 m of the hull |

  Scenario: Contracts, from the board to the payment
    When the unit tests in tests/unit/rules-contracts.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A board posts the same contracts whenever it is read within five days, and different ones in the next five |
      | A board draws 3 to 5 contracts, and never posts one that has been taken |
      | A delivery of 4 to 25 crates goes 1 to 4 jumps and pays 150 cr, 140 a jump, and a quarter of the cargo's base price; it is due in the gate days there plus 2.5 days a jump plus 4 |
      | A courier run goes 2 to 6 jumps and pays 300 cr, 170 a jump, and 12 for each day the mail would take; it is due in the gate days there plus 1.8 days a jump plus 3 |
      | A passage for 1 to 4 passengers goes 1 to 4 jumps, pays 200 cr and 260 for each passenger for each jump, and is due when a delivery would be |
      | Deliveries, courier runs, and passages go only to systems where someone other than a people with Closed ports has settled |
      | A bounty is on 2 to 5 raiders, in a system within 3 jumps where raiders are common; it pays 1,200 cr and 650 a raider, and is due in the gate days there plus 12 |
      | A bounty on the board's own system ends "They'll find you when you leave the dock.", and any other ends "They'll find you when you arrive." |
      | Every entry to a bounty's system puts out the raiders still owed, 2,500 to 5,000 from the system's centre and with their armour whole |
      | The first time a pack is put out on arrival the note reads "Bounty target located in <system>. Marked red on radar.", and every time after it reads "Bounty target still in <system>: N left. Marked red on radar." |
      | A bounty that is done, abandoned, or lapsed puts out no raiders |
      | A marked raider destroyed by any ship takes 1 off what its bounty still owes, and the last one completes the contract |
      | A mining contract asks for 10 to 30 units of Raw Ore or Water Ice, or 3 to 8 of Lattice Crystal or Rare Isotopes, brought to the board that posted it within 15 days, and pays 1.9 times their base price |
      | A survey asks for 2 or 3 unscanned worlds in a system 1 to 4 jumps away; it pays 700 cr, 420 a world, and 500 more in unclaimed space, and is due in the gate days there plus 16 |
      | Every contract's pay is rounded to the nearest 10 cr |
      | A board within 6 jumps of a black hole's station, a derelict adrift by a neutron star, the Vesperi's hall, or a multiple star with two gates posts a quest there on 7 boards in 10, and always the same quest |
      | A quest pays 1,500 cr and 380 a jump to carry a researcher to a black hole's station, 1,300 and 340 to carry a historian to the Vesperi, 1,700 and 300 to inspect a derelict, and 600, 450 a sun, and 260 a jump for a tour of a multiple star |
      | A completed contract pays in full, earns 4 standing with its client, and is counted among the contracts done |
      | A contract past its deadline is struck off at the next day's reckoning, and costs 4 standing with its client |

  Scenario: The captain's papers, as js/flight works them out
    When the unit tests in tests/unit/rules-papers.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A new captain's papers name her people by its proper name and its common name, with its body, its mass, its size as the encyclopedia gives it, and its 2 traits |
      | A new captain's papers name the civilisation she belongs to, her standing with it, which is Neutral (10), and the port and the system she starts at |
      | A new captain's papers give her ship as a Wren Skiff by Halvorsen Yards, paid off, mostly, with 60 armour, 40 shield, a hold of 20, 1 weapon mount fitted with a Pulse Laser, 3 berths, and 1 deckhand at 5 cr a day |
      | Working out the papers changes nothing in the career |

  Scenario: A contract taken leaves the board, and the others stay as they were
    Given Ilse Varga, a new captain in galaxy 21
    When she signs for the first courier run on the capital's board
    Then the board no longer offers that work
    And every other contract on the board is as it was

  Scenario Outline: A wrong number fails the test named for its rule, and only that one
    Given a copy of the game's rules in which <the number> is <wrong> instead of <right>
    When the unit tests in tests/unit/<tests> are run on the copy
    Then exactly one test fails: the one for the rule that begins "<rule>"

    Examples:
      | the number                                         | right  | wrong  | tests                    | rule                            |
      | the standing lost for firing on a peaceful ship    | 4      | 5      | rules-combat.test.js     | Firing on a peaceful ship       |
      | the distance at which a nuclear warhead arms       | 300 m  | 200 m  | rules-missiles.test.js   | A conventional warhead arms     |
      | the morale below which a day adds to the grumbling | 10     | 15     | rules-mutiny.test.js     | A day with morale under 10      |
      | the hull strain of an about-face during the spool  | 8%     | 10%    | rules-hyperdrive.test.js | Swinging round during the spool |
      | a courier's pay for each jump                      | 170 cr | 190 cr | rules-contracts.test.js  | A courier run                   |

  Scenario: The next session is told where a rule's test goes
    Then tests/README.md says a rule of flight or society gets a unit test named for it, in the rules file for its subject
