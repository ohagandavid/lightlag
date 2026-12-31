Feature: The right word
  Much of what the game writes is put together as she plays: a ship's name goes into a sentence, a
  number goes before a noun, and a government is named after its system. In some of those places
  the English came out wrong. "A iron-age civilisation of Skeer lives below." "You now fly a Atlas
  Freighter." "Fly 1 stargazers across the ternary system Dunossfi." This story puts the words
  right. It changes writing alone: no price, no contract's pay, no people, no colour, and no draw
  of the dice is different, so every galaxy is the galaxy it was.

  A and an. A word or a number that is said with a vowel sound first now has "an": an iron-age
  civilisation, an Atlas Freighter, an engineer, an ore barge, an ancient spiral galaxy, an 8,400
  cr deductible. It goes by the sound and not by the letter: an hour and an X-class star, but a
  one-way link and a uranium mine. A number goes by how it is said: 1,800 is "one thousand eight
  hundred", so it has "a", and 18,000 has "an". "A" was wrong in 12 places, one of them the
  landing page of 3 in 5 worlds whose people have not yet left the ground. A patrol that a cheat
  code calls up is now "a patrol ship of" its government, as no article fits before a name that
  starts with "The".

  Small words in names. About 1 government in 3 had a capital too many: "Oligarchy Of Ithmorsar",
  "Free Communes Of Sensha", "Deep Hold Of Shapridar". Inside a name "of" and "the" are now
  small, as they already were in the names of ports ("Fog-Counting-House of Talprivel"). A "The"
  that begins a name keeps its capital.

  Natives. A people marked as native to a system was said to have "evolved here", even aboard a
  ship the size of a town, still under way, and in one system after another. They are now "natives
  of this system": "Enneth (spiders) · 35% · natives of this system". The words no longer say where
  a people evolved, so they are true of a ship, a station, and a world alike, whatever homeworld
  the Encyclopedia Galactica gives. The other ways of coming to a port keep their words, "natives,
  under conquest" and "natives, joined peacefully" among them.

  One of a thing. Half of all tours are for 1 stargazer, and the board wrote "Fly 1 stargazers"
  and "Needs 1 free berths". A count of 1 now has the singular, there and in the days left on a
  contract, the days before news arrives, the age of news, the customs' "1 unit of dreamspore",
  and the console's "1 passenger". One of any good found in a wreck or on a landing is a crate of
  it, "1 crate of data cores", where it was "1 data cores". The landing party's "1 xeno-artifact"
  was right, and stays.

  Peoples. A people's name was used where its adjective belongs. The cantina and the crew page now
  say "Noor Haddad · Human · Xenolinguist", a scan says "Human Wren Skiff" and "Raider Wren
  Skiff", ruins were "built by Human hands", a world is "a pre-spaceflight Human world", in its
  entry and on the gate map, and a government is the "Human Commune of Bello". On meeting a people
  the display says "New species logged: Humans." or "New species logged: the Quiet.", where it said
  "the Humans" and "the The Quiet". A word of advice in a cantina does the same, and so does the
  rumour of a world "where Humans haven't left the ground yet". The name is still a link to the
  people's entry.

  Capitals. Every sentence starts with one, among them two that did not: a line the stargazers
  prompt ("Someone in the hold starts to sing. The red dwarf burns on, indifferent and beautiful.
  (2 of 3 suns)"), and the first line of an organisation's entry ("System government, Neutral
  Good. Standing Neutral (5)."). After "Founded by Humans;" the small letter is right, and stays.

  Passengers. A third of the contracts to transport passengers named a group for 1 of them, or one
  person for several: "1 passenger (pilgrims)", "3 passengers (a very quiet diplomat)". Each of
  the 7 kinds now has words for one and words for several, and a choir counts as several:
    - a pilgrim, and pilgrims;
    - a refugee, and refugees;
    - a surveyor, and surveyors;
    - a touring singer, and a touring choir;
    - a brood-auditor, and brood-auditors;
    - a honeymooner, and honeymooners;
    - a very quiet diplomat, and very quiet diplomats.

  A saved career. Names are made again from the galaxy's seed each time it is loaded, so an old
  career shows the new writing at once, and nothing in it has to be converted. Text that was saved
  as text stays as it was: the last 80 lines of its log, the contracts it has accepted, and the
  news it has heard. Most news goes in about 200 days, but wars and treaties stay for the whole
  career, with the old names in them.

  Where the rules live. The words "a" and "an" and the count of 1 are word tools in js/core, which
  anything may use. Names belong to js/catalog, js/galaxy, and js/system, and contracts to
  js/society. The GUI only shows what they write.

  Choices made here that David did not make:
    - "natives of this system" for "evolved here";
    - the words for one passenger and for several, of which "a touring singer", "a honeymooner",
      and "very quiet diplomats" are new to the game;
    - "1 crate of" for 1 of any good, whether its name is a plural or not;
    - "a patrol ship of" a government, in the cheat code's answer;
    - "Raider" as the raiders' adjective, and no "the" before Humans and Freeholders;
    - old lines of a saved log and old news left as they were written. Where one holds an old name,
      "Free Communes Of Sensha", that name is no longer a link in it.

  The 13 rules this story adds or changes. Each is the title of a unit test. Each test loads only
  the part of the game its rule lives in, and no page:
    - tests/unit/core.test.js, with js/core alone: rules 1, 2, and 5; rule 2 reads the scripts;
    - tests/unit/who-lives-here.test.js, with part('system'): rule 4;
    - tests/unit/right-word.test.js: rules 3 and 9 with part('system'), rule 13 with
      part('society'), rule 11 with part('flight'), rules 6, 7, and 10 with part('port'), and
      rules 8 and 12 with part('encyclopedia').
  What the crew page, the cantina, the board, and the console show is held by the scenarios below.
    1. A word or a number takes "an" when it is said with a vowel sound first, as 8, 11, 18, 8,400,
       11,500, 18,000, hour, iron-age, and X-class are, and "a" when it is not, as 1, 110, 1,800,
       one-way, uranium, and Union are.
    2. 0 scripts in js/ write "a" or "an" themselves right before a name or a number that they put
       into a sentence.
    3. In a name the galaxy makes, "of" and "the" are small everywhere but as its first word: 0
       names within 6 jumps of the start in galaxies 21, 424242, and 7 have " Of " or " The " inside
       them.
    4. A people marked as natives is called "natives of this system", and 0 ports say that a people
       evolved there.
    5. A count of exactly 1 is followed by the singular ("1 day"), and every other count by the
       plural ("0 days", "2 days").
    6. 0 contracts, notices, and lines of salvage read "1" and then a plural.
    7. In a wreck or on a landing, 1 of any good reads "1 crate of" it.
    8. Before a noun, and for 1 person, a people is named by its adjective (Human, Freeholder,
       Quiet, and Raider): 0 scans, ruins, and worlds before spaceflight say "Humans", "Freeholders",
       "The Quiet", or "Raiders" there.
    9. 0 governments within 6 jumps of the start in galaxies 5, 6, and 37 have a name that starts
       with "Humans ".
    10. A notice of a new people, a word of advice about one, and a rumour of one that has not left
        the ground name Humans and Freeholders with 0 "the" before them, and every other people with
        exactly 1.
    11. In each of the 3 lines a tour's stargazers prompt, 0 sentences start with a small letter.
    12. In the first line of every organisation's entry, 0 sentences start with a small letter.
    13. A contract to transport 1 passenger names one person, and one to transport 2, 3, or 4 names
        several, by the 7 pairs above.

  Stories, tests, and screens that change with this one, and how:
    - who-lives-here: CHANGES by rule 4. Its prose lists "evolved here" among "the words the game
      has already", and its unit test holds the same words; both become "natives of this system".
      Its scenarios read the words from the game, and stand as written;
    - the-toolbox: CHANGES by rules 1 and 5. Its prose lists the word tools of js/core, and
      tests/unit/core.test.js names them; both gain the tool for "a" and "an" and the tool for a
      count, which moves there from js/flight;
    - one-part-at-a-time: stands as written. Its table lists only the files that load one part, and
      right-word.test.js loads several;
    - binary-stars and ternary-stars: stand as written, but one of their steps
      (tests/stories/steps/stellar.js) looks for "stargazers" on the board, and must take
      "1 stargazer" too;
    - the-encyclopedia-galactica: stands as written, as "Transport 1 passenger (a very quiet
      diplomat)" is still what the board says;
    - the-small-print: stands as written, as its customs find 2 crates or more;
    - screens: @missiles, @primitive, @icehold, @peoples, @quarters, @alien, @cantina, and @cook
      change by a word or two each. None is added.

  # ---------- a and an ----------

  Scenario: An iron-age people
    # Yrsha II, 5 jumps from the capital, where the Skeer have not left the ground yet
    Given Thea Lindgren, a new captain in galaxy 424242
    And she has plenty of food
    And she flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And she has cast off from the capital
    When she travels to the nearest world with a primitive people and lands
    Then the landing page says "An iron-age civilisation of Skeer lives below."

  Scenario: A new Atlas Freighter
    Given Thea Lindgren, a new captain in galaxy 424242
    And she has 250,000 credits
    When she docks at the capital's shipyard and buys an Atlas Freighter
    Then her log has the line "Bought an Atlas Freighter."

  Scenario: The cheat code for a ship
    Given Thea Lindgren, a new captain in galaxy 424242
    And she has cast off from the capital
    When she enters the cheat code "hull atlas"
    Then the ship's display says "You now fly an Atlas Freighter (large class)."

  Scenario: The insurer's deductible
    Given the difficulty is Hard
    And Thea Lindgren, a new captain in galaxy 424242
    And she has cast off from the capital
    And she enters the cheat code "hull kestrel"
    When her ship is destroyed
    Then the insurer's offer comes up a couple of seconds later
    And the offer says "will replace your Kestrel Interceptor for an 11,500 cr deductible"

  Scenario Outline: It goes by the sound
    Given the toolbox alone, with nothing else and no page
    When the toolbox puts "a" or "an" before "<word>"
    Then it writes "<written>"

    Examples:
      | word      | written      |
      | iron-age  | an iron-age  |
      | stone-age | a stone-age  |
      | hour      | an hour      |
      | X-class   | an X-class   |
      | one-way   | a one-way    |
      | uranium   | a uranium    |
      | Union     | a Union      |
      | 8,400     | an 8,400     |
      | 11,500    | an 11,500    |
      | 18,000    | an 18,000    |
      | 1,800     | a 1,800      |
      | 110       | a 110        |

  # ---------- names ----------

  Scenario: The Free Communes of Sensha
    Given Thea Lindgren, a new captain in galaxy 424242
    And she has plenty of food
    And she has cast off from the capital
    When she travels to Sensha Station, three jumps away, and docks
    Then the port's header names its government "Free Communes of Sensha"
    And the first line of that government's entry begins "System government, Neutral Good. Standing "

  Scenario: No name has a capital too many
    When every organisation within six jumps of the start is named in galaxies 21, 424242, and 7
    Then none has "Of" or "The" anywhere but at its start
    And galaxy 424242 names one "Free Communes of Sensha"

  Scenario: An old career shows the new names, and keeps its old lines
    Given Thea Lindgren, a new captain in galaxy 424242
    When they import their career with a log of one plain entry, "Bought a Atlas Freighter." on day 3
    Then the console's Log tab shows "Bought a Atlas Freighter.", and nothing else
    And the government of Sensha is named "Free Communes of Sensha"

  # ---------- peoples ----------

  Scenario: Natives aboard a ship under way
    # Wanderer Babel, a carrier with Enneth aboard
    Given Thea Lindgren, a new captain in galaxy 424242
    And she has plenty of food
    And she has cast off from the capital
    When she travels to the nearest port where five peoples live, built by a people who are not the largest of them, and docks
    Then the overview calls the Enneth "natives of this system"
    And nowhere does it say "evolved here"

  Scenario: One hand is a Human
    Given Thea Lindgren, a new captain in galaxy 424242
    And a human medic has signed on
    And she has cast off from the capital
    Then the console's crew page says "Human · "
    And the console's crew page no longer says "Humans"

  Scenario: Scanning a Human ship
    Given Thea Lindgren, a new captain in galaxy 424242
    And she has cast off from the capital
    And a Human trader is 300 metres away
    When she targets it and scans it
    Then the scan names the ship's people "Human", and not "Humans"

  Scenario: Meeting the Quiet
    Given Thea Lindgren, a new captain in galaxy 38
    And she has plenty of food
    And she has cast off from the capital
    When she travels to Talmor, six jumps away, where the Quiet live
    Then the ship's display says "New species logged: the Quiet."

  Scenario: A government of Humans
    Given Thea Lindgren, a new captain in galaxy 5
    And she has plenty of food
    And she has cast off from the capital
    When she travels to Fort Bello, six jumps away, and docks
    Then the port's header names its government "Human Commune of Bello"

  # ---------- one of a thing ----------

  Scenario: One stargazer, one passenger, one day, and one hand
    # Sol Reyes, a human engineer, is for hire at Talprivel on day 0
    Given Thea Lindgren, a new captain in galaxy 424242
    And she has 1 passenger aboard, 1 day left to deliver them, and no berth free
    And news in Talprivel's cantina is 1 day ahead of lightlag
    And Thea docks at Fog-Counting-House of Talprivel, a port in the capital's system
    When she opens the contracts tab
    Then the board offers "Fly 1 stargazer across the ternary system Dunossfi"
    And that offer ends "Needs 1 free berth.", and is refused with "Needs 1 free berth"
    And her own contract has "1 day left"
    When she opens the cantina tab
    Then the cantina says "1 day before it would arrive by lightlag"
    And the cantina offers Sol Reyes as "Human · Engineer"
    And the console's ship page says "1 passenger"

  Scenario: Customs find one crate
    Given Thea Lindgren, a new captain in galaxy 21
    And she has 3,000 credits and 1 crate of dreamspore
    And she has cast off from the capital
    When she docks at the capital again and customs search her hold
    Then a note says "Customs found 1 unit of dreamspore. Confiscated, fined 340 cr."

  # ---------- contracts ----------

  Scenario: Every board counts its passengers and names them to match
    When every contract board within four jumps of the start is read on days 0, 10, and 20 in galaxies 21, 424242, and 7
    Then no contract reads "1" and then a plural
    And each contract to transport 1 passenger names one person
    And each contract to transport 2, 3, or 4 passengers names several

  Scenario: The stargazers sing
    Given Thea Lindgren, a new captain in galaxy 424242
    And a ternary system with at least two gates lies within sixteen jumps
    And a job board near it offers to fly stargazers across it
    When she takes the job and travels there gate by gate
    And she flies past each of the three suns within two AU
    Then the stargazers marvel at each sun as she passes it
    And every sentence of the three lines they prompt starts with a capital
