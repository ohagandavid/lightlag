Feature: Habitats, barracks and drones on capital ships
  Every capital ship can fit three new modules at an outfitter, each taking one free bay,
  and as many of each as it has bays for. A Habitat module houses 5,000 civilians
  (60,000 cr), a Barracks module houses 100 marines (50,000 cr), and a Drone factory
  (80,000 cr) builds and keeps 4 remote-piloted drones. The worldship's City, home to
  30,000, is larger still: only a worldship has one, built into the hull, and no outfitter
  sells one.

  People who move aboard come from the port where the module is fitted, and live by
  their own civilisation's customs. Residents pay rent each day: 20 cr per thousand among
  Humans, 30 among the Kesh, 15 among the Vashti and 25 among Freeholders. The Thalm and
  the Oru are post-scarcity: their people live aboard for free and charge nothing. Marines
  draw pay by the same rule, 2 cr each a day, except Thalm and Oru marines, who serve for
  free. A captain who can't make payday loses the marines, and they leave at the next port.

  Marines hold the bridge: with a barracks manned, a mutiny is put down instead of losing
  the ship. Drones are piloted from inside the capital ship, so they land where the crew
  can't breathe, and they carry cargo into habitats too harsh for the crew, so trade there
  needs no cargo tether.

  Background:
    Given Anika Strand, a new captain in galaxy 21
    And she carries plenty of food
    And she has cast off from the capital

  Scenario: The new modules are sold only to capital ships
    Given she flies an Ironside Cruiser
    When she docks at an outfitter
    Then it offers Habitat, Barracks and Drone factory modules
    And it offers no City module
    When she flies a Wren Skiff and docks at an outfitter
    Then it offers none of the three

  Scenario: Every module takes a free bay
    Given she flies an Ironside Cruiser
    When she docks at an outfitter and fits Habitat modules until her bays are full
    Then she has six Habitat modules and 30,000 residents aboard
    And she can fit no Barracks or Drone factory

  Scenario: Human residents pay rent
    Given she flies a Concord Fleet Carrier
    When she fits two Habitat modules at a Human port
    And ten days pass
    Then her residents have paid 2,000 credits in rent

  Scenario: Post-scarcity residents live aboard for free
    Given she flies a Concord Fleet Carrier
    When she fits two Habitat modules at an Oru port
    And ten days pass
    Then her residents have paid nothing in rent
    And her ship's record says Oru residents charge no rent

  Scenario: The worldship's city still pays its way
    Given she flies a Wayfarer Worldship
    When ten days pass
    Then her residents have paid 6,000 credits in rent

  Scenario: Marines draw pay and hold the bridge
    Given she flies a Concord Fleet Carrier with a Barracks module fitted at a Human port
    When a day passes
    Then she has paid 200 credits to her marines
    When her crew's morale falls below 10 for three days
    Then the marines put down the mutiny
    And she still flies her Concord Fleet Carrier

  Scenario: Unpaid marines walk off
    Given she flies a Concord Fleet Carrier with a Barracks module fitted at a Human port
    And she has no credits
    When a day passes
    Then the marines quit
    And the Barracks stands empty

  Scenario: Drones explore a world the crew can't survive
    Given she flies an Ironside Cruiser with a Drone factory
    When she lands on a world whose hazard exceeds her environment tolerance
    Then she can send the drones down
    When she sends the drones down
    Then they bring back what they found and no crew member is hurt

  Scenario: Drones visit a habitat too harsh for the crew
    Given she flies an Ironside Cruiser with a Drone factory
    When she docks at a station whose interior exceeds her environment tolerance
    Then she trades at full prices, with no cargo tether, because the drones carry the cargo

  Scenario: The outfitter shows the new modules
    Given she flies a Concord Fleet Carrier
    When she docks at an outfitter
    Then the outfitter screen looks right
