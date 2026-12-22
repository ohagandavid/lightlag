Feature: Refits, repairs, and shore leave
  An outfitter buys back what it sells for half the price: weapons, facilities, engines, and
  HUDs. Missiles are sold one at a time or by the handful, until the magazine is full. The
  services desk mends the hull at 3 cr a point, as far as the purse reaches, and its
  cartography office buys survey data at face value, or for 30% more at a research station.
  Shore leave lifts morale by 4 for one day and by 12 for five, while the crew eat, draw
  their pay, and catch up on the news. A capital ship's empty barracks and habitats are
  filled at any outfitter from that port's people, at no charge, and a lost escort is
  replaced at a shipyard for the price of its hull.

  People who live aboard are named as a captain would say it: Human marines and Freeholder
  residents, not "Humans marines".

  Nothing else about how the game plays changes. A captain could already do all of this in
  port; no story played it until now.

  Background:
    Given Vera Lindholm, a new captain in galaxy 21
    And she docks at the capital's O'Neill cylinder
    And she has 1,000,000 credits

  # ---------- the outfitter ----------

  Scenario: A weapon is fitted, and sold back for half its price
    When she takes command of a Kestrel Interceptor
    And she fits a Mass Driver at the outfitter
    Then it costs her 7,500 credits
    And her hardpoints carry a Pulse Laser and a Mass Driver
    When she has the Mass Driver removed
    Then she is paid 3,750 credits
    And her hardpoints carry only a Pulse Laser

  Scenario: A facility is sold back for half its price, and its bay is free again
    When she fits an Env-suit Locker at the outfitter
    Then it costs her 5,000 credits
    And her environment tolerance is 2
    When she has the Env-suit Locker removed
    Then she is paid 2,500 credits
    And her environment tolerance is 1
    And her one facility bay is free

  Scenario: Strafe engines are sold back for half their price
    When she buys strafe engines at the outfitter
    And she has the strafe engines removed
    Then she is paid 700 credits
    And her ship has no strafe engines

  Scenario: Engines built into the hull are not the outfitter's to buy
    Given she flies a Halvorsen Bollard Tug with strafe engines
    When she looks over the engines at the outfitter
    Then it lists her strafe engines and her forward engine as fitted
    But it offers to remove neither

  Scenario: A HUD is sold back for half its price
    When she fits a Tactical HUD at the outfitter
    Then it costs her 7,500 credits
    When she has the Tactical HUD removed
    Then she is paid 3,750 credits
    And her console has no Tactical HUD

  Scenario: Missiles are bought one at a time or by the handful, until the magazine is full
    When she buys 1 guided conventional missile at the outfitter
    Then it costs her 450 credits
    And her launcher is set to fire guided conventional missiles
    When she buys unguided conventional missiles by the handful
    Then it costs her 900 credits
    And her magazine holds 1 guided and 3 unguided conventional missiles
    And the outfitter sells her no more, as a Wren Skiff's magazine holds 4

  # ---------- the services desk ----------

  Scenario: The hull is mended at 3 credits a point
    Given her hull has taken 40 points of damage
    When she has the hull repaired at the services desk
    Then it costs her 120 credits
    And her hull is sound

  Scenario: A thin purse buys part of a repair
    Given her hull has taken 40 points of damage
    And she has 60 credits
    When she has the hull repaired at the services desk
    Then 20 points of damage are mended and 20 remain
    And she has no credits left and is not in debt

  Scenario: The cartography office buys survey data
    Given she carries survey data worth 400 credits
    When she sells her data at the cartography office
    Then she is paid 400 credits
    And she has no data left to sell

  Scenario: A research station pays 30% more for data
    Given she carries survey data worth 400 credits
    When she docks at a research station and sells her data at the cartography office
    Then she is paid 520 credits

  Scenario Outline: Shore leave lifts morale while the crew eat and draw their pay
    Given she has plenty of food and a crew morale of 60
    When she rests <days> at the services desk
    Then the calendar has moved on <days>
    And her crew's morale is <morale>
    And she has paid <wages> credits in wages
    And the crew have eaten <crates> of food staples

    Examples:
      | days   | morale | wages | crates   |
      | 1 day  | 64     | 5     | 1 crate  |
      | 5 days | 72     | 25    | 5 crates |

  Scenario: The news catches up during shore leave
    Given news of a famine in a neighbouring system is 3 days short of reaching the capital
    When she rests 1 day at the services desk
    Then she has not heard of the famine
    When she rests 5 days at the services desk
    Then she has heard of the famine
    And the services desk says how many new items of news arrived

  # ---------- capital ships ----------

  Scenario: Marines who walked off are replaced at an outfitter, from that port's people
    Given she flies a Concord Fleet Carrier with a Barracks module fitted at a Human port
    And she has 0 credits
    When a day passes
    Then the marines quit
    When she has 1,000,000 credits
    And she recruits marines at a Thalm port
    Then 100 Thalm marines report aboard, at no charge
    When ten days pass
    Then she has paid her Thalm marines nothing, as they serve for free

  Scenario: An empty Habitat module is filled at an outfitter
    Given she flies a Concord Fleet Carrier with an empty Habitat module
    When she invites residents at a Human port
    Then 5,000 Human residents move aboard, at no charge
    When ten days pass
    Then her residents have paid 1,000 credits in rent

  Scenario Outline: People aboard are named as a captain would say it
    Given she flies a Concord Fleet Carrier
    When she fits a Barracks module and a Habitat module at a <people> port
    Then the outfitter tells her that 100 <people> marines report aboard and 5,000 <people> residents move aboard
    And her ship's record lists 100 <people> marines and 5,000 <people> residents
    And it gives their rent as <rent> credits per thousand a day, by <people> custom

    Examples:
      | people     | rent |
      | Human      | 20   |
      | Freeholder | 25   |
      | Kesh       | 30   |
      | Oru        | 15   |

  Scenario: A Habitat module sold back takes its residents with it
    Given she flies a Concord Fleet Carrier
    When she fits two Habitat modules at a Human port
    And she has one Habitat module removed at an outfitter
    Then she is paid 30,000 credits
    And 5,000 residents remain aboard

  Scenario: A Drone factory sold back takes its drones with it
    Given she flies an Ironside Cruiser with a Drone factory
    When she has the Drone factory removed at an outfitter
    Then she is paid 40,000 credits
    And she has no drones aboard

  Scenario: A lost escort is replaced at a shipyard for the price of its hull
    Given she flies a Concord Fleet Carrier
    And she has lost one of her 4 Sclerite escorts
    When she buys a Sclerite escort at the shipyard
    Then it costs her 62,000 credits
    And her hangar holds 4 of 4 escorts
    And the shipyard sells her no more
