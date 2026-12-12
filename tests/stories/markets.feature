Feature: Markets
  Every station trades in what its economy makes and needs. Prices move as you trade,
  recover over the weeks, and spike where news of trouble has arrived.

  Background:
    Given Ilse Varga, a new captain in galaxy 3
    And she docks at the capital's O'Neill cylinder

  Scenario: Buying and selling through the market screen
    Given Ilse has an empty hold
    When she buys 5 crates of food staples at the market
    Then she has paid for 5 crates of food staples
    When she sells all of her food staples
    Then her hold is empty again
    And she got back less than she paid

  Scenario: The hold and the purse have limits
    When Ilse buys as many textiles as the market will sell her
    Then her hold is full but not overfull
    When she is down to 10 credits and tries to buy electronics
    Then she gets no electronics and is not in debt

  Scenario: A sold-out market restocks over the weeks
    Given the market has sold out of food staples
    When the market has 60 days to recover
    Then food staples are cheaper again
    And the stock of food staples is back near its usual level

  Scenario: A plague raises the price of medicine only where it strikes, only while it lasts
    When a ten-day plague breaks out in the capital system
    Then medicines cost more than twice as much as before
    But medicines cost the same as before in a neighbouring system
    When the plague has run its course
    Then medicines are cheaper again
