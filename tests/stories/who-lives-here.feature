Feature: Who lives here
  A port's overview used to open with one line about the people who built it, with nothing to
  say whose line it was: "Not spiders. Nine legs, no back to sneak up on" over a station where
  half the residents are Human. The builders are often not the people a captain will meet there.
  Within six jumps of the start of galaxy 21, at nearly half of the ports, the people who
  built the place are not the largest share of those who live in it; at the start itself, the
  Kesh-built station Hive Shayr is 49% Human, 46% Kesh, and 5% Tasseth.

  Now the overview says who lives at a port, under the heading "Who lives here". It counts the
  peoples, describes the largest first and in full, and then describes every other people
  living there, each by name, however small its share and however many there are. The builders
  are named too, as the builders.

  Every people who can live at a port or build one has a port descriptor: three sentences that
  name the people and say what they are, where they are at home, and how to get on with them.
  That is each of the 26 major species, the Freeholders, and the Vesperi. The texts are in the
  catalogue, and David's copy to read is species/descriptors.md in the project's files. The one
  line each people has today stays where it is, in the codex, beside the body, the home, and the
  traits the codex already lists; raiders and void fauna live at no port and keep their one line.

  What the overview shows, top to bottom, where the one line used to be:
    - the sentence about the kind of place, as before;
    - the heading "Who lives here", and a sentence that counts the peoples: "Only the Vashti
      live here.", "Four peoples live here, and most are Enneth.", or, where the largest are no
      more than half, "Three peoples live here, and Humans are the largest of them.";
    - an entry for each people, largest share first: a heading such as
      "Enneth (spiders) · 62% · settled here", with " · built this place" added for the
      builders, and under it the people's descriptor: all three sentences for the first entry,
      and the opening sentence alone for every other;
    - the rest as before: governments, the local situation, and cold company.
  Beside it, the Peoples row lists every people with its share and how it came there, no longer
  the first four only, and a new row, "Built by", names the builders. The gate map's system
  panel lists every people of a system in the same way.

  A people's name is written as the game writes it in a sentence: "the" before every name but
  Humans and Freeholders, and "the Quiet" with a small "t". How a people came there is said in
  the words the game has already: evolved here, settled here, migrated here peacefully, arrived
  as conquerors, natives under conquest, arrived as refugees, and natives who joined peacefully.

  Nothing else changes: who builds a port, who lives in it, its interior, its hazard, its
  shipyard, its cantina, and its rent are as they were, and no galaxy is generated differently.

  The rules this story adds or changes. Each becomes the title of a unit test:
    1. Each of the 26 major species, the Freeholders, and the Vesperi has a port descriptor of
       exactly 3 sentences and 40 to 70 words.
    2. A port descriptor's opening sentence is at most 30 words and names its people: a major
       species by its proper name and its common name.
    3. The overview describes the peoples who live at a port in order of share, largest first,
       whoever built it; 2 peoples with equal shares come in the roster's order.
    4. The people with the largest share are described by all 3 sentences of their descriptor,
       and every other people by its opening sentence alone.
    5. Every people living at a port has an entry in the overview and a line in its Peoples
       row, however small its share and however many there are: no list of peoples stops at 4.
    6. Each entry is headed by the people's name, its common name where it has one, its share
       as a whole percentage, and how it came there; a share below 1% reads "under 1%".
    7. The overview counts the peoples living at the port in words, and says "most" of the
       largest only where its share is more than 50%.
    8. The overview names the people who built the port in a "Built by" row, and marks their
       entry "built this place".
    9. Builders who do not live at their port are described last, by their opening sentence,
       with no share.
    10. A port with no count of its own is described by the peoples of its system; where the
        system has none, the overview says "Nobody has counted who lives here." and describes
        the builders alone, by all 3 sentences.

  Stories and screens that change with this one, and how:
    - screens: "Docked at the capital" (@overview), "The cold aliens of a rogue planet"
      (@icehold), and "Docked on a phone" (@gamepad-dock) show the new overview, and so change;
      the gate map's screens (@map, @map-small, @map-close, and @hypertarget) change only where
      the system shown has more than 4 peoples. A new screen, @peoples, is added.
    - the-catalogue-adds-up: beside the one line it asks of every people, it asks a port
      descriptor of every people who can live at a port or build one.
    - galactic-species: stands as written; its codex scenario still reads each species' one line.
    - cold-company, white-dwarfs, and the-small-print dock at ports and read other parts of
      the overview, and stand as written.

  Background:
    Given Petra Lindqvist, a new captain in galaxy 21

  # ---------- the descriptors ----------

  Scenario: Every people who lives at a port can be described
    When the catalogue lists the peoples who can live at a port or build one
    Then they are the 26 major species, the Freeholders, and the Vesperi
    And each has a port descriptor of three sentences, 40 to 70 words long
    And each opening sentence is at most 30 words, and names its people
    And each major species' opening sentence gives its proper name and its common name
    And each still has its one line for the codex

  # ---------- who the overview leads with ----------

  Scenario: The overview leads with the people who live there, not the people who built it
    Given Petra has plenty of food
    And a port built by one people where another people are the largest share lies within eight jumps
    When she flies there and docks
    Then the overview has the heading "Who lives here"
    And its first entry is the people with the largest share, described by all three sentences of their descriptor
    And the builders' entry comes after it, marked "built this place"
    And the "Built by" row names the builders
    And the builders' old one line is nowhere on the overview

  Scenario: Most, or only the largest
    Given Petra has plenty of food
    And a port where one people are more than half of several lies within eight jumps
    And a port where several peoples live and none is more than half lies within eight jumps
    When she flies to the first and docks
    Then the overview counts its peoples in words, and says most are the largest
    When she flies to the second and docks
    Then the overview counts its peoples in words, and says the first are the largest of them
    And it does not say "most"

  Scenario: A port of one people
    Given Petra has plenty of food
    And a port where only one people live lies within eight jumps
    When she flies there and docks
    Then the overview says only that people live there
    And they are described by all three sentences of their descriptor
    And the overview has no other entry

  # ---------- everyone who lives there ----------

  Scenario: Five peoples at one port, and every one of them is discussed
    Given Petra has plenty of food
    And a port where five or more peoples live lies within eight jumps
    When she flies there and docks
    Then the overview has an entry for every people living there, largest share first
    And each entry is headed by the people's name, its common name, its share, and how it came there
    And the first entry holds all three sentences of its people's descriptor
    And every other entry holds its people's opening sentence, and no more
    And the Peoples row lists every one of them, not the first four

  Scenario: However they came there
    Given Petra has plenty of food
    And a port where natives live under conquest lies within twelve jumps
    When she flies there and docks
    Then the conquerors and the conquered each have an entry
    And one is headed "arrived as conquerors" and the other "natives, under conquest"

  Scenario: The smallest share still gets its entry
    When the overview is drawn for a port where one people in two hundred are Skeer
    Then the Skeer have an entry, headed "under 1%"
    And the Peoples row lists them as "under 1%"

  Scenario: The gate map lists every people of a system
    Given Petra has plenty of food
    And a system where five or more peoples live lies within eight jumps
    When she flies there, opens the map, and selects that system
    Then the system panel lists every one of its peoples, with its share and how it came there

  # ---------- the builders ----------

  Scenario: Builders who do not live there are still named
    Given Petra has plenty of food
    And a port whose builders are not among those who live there lies within eight jumps
    When she flies there and docks
    Then the entries of those who live there come first, largest share first
    And the builders' entry comes last, headed "built this place" with no share
    And it holds their opening sentence, and no more

  Scenario: A port nobody has counted
    Given Petra has plenty of food
    And a claim station in a system where nobody is counted lies within eight jumps
    When she flies there and docks
    Then the overview says "Nobody has counted who lives here."
    And the builders are described by all three sentences of their descriptor
    And the Peoples row names the builders, with no share

  Scenario: A port without a count of its own speaks for its system
    Then Petra is docked at the capital
    And the overview describes each people of the capital's system, largest share first

  # ---------- the minor peoples ----------

  Scenario: Only the Vesperi live in an Ember Hall
    Given a white dwarf with the ancient race lies within sixteen jumps
    And Petra has plenty of food
    When she travels there gate by gate
    And she docks at the ancient race's settlement
    Then the overview says "Only the Vesperi live here."
    And the Vesperi are described by all three sentences of their descriptor
