Feature: Contracts
  Station boards post deliveries, courier runs, bounties and surveys. They pay on
  completion and cost reputation when they lapse.

  Background:
    Given Ilse Varga, a new captain in galaxy 21

  Scenario: A delivery pays on arrival
    Given Ilse has 50,000 credits, 8 cargo pods and 60 crates of food staples
    And the contract board at the capital offers a delivery or a courier run
    When she accepts it
    And she casts off, travels to its destination and docks there
    Then she is paid at least the agreed fee
    And she has no contracts left
    And the contract is gone from the board where she took it

  Scenario: A missed deadline costs reputation
    When Ilse accepts the first contract she can take on the board
    And its deadline passes
    Then she has no contracts left
    And whoever posted it thinks less of her

  Scenario: Bounty hunters find their quarry waiting
    Given Ilse has signed a bounty on 3 raiders in a nearby system
    When she casts off and travels there
    Then 3 marked raiders are waiting for her
    When she destroys them all
    Then the bounty is complete and has paid at least 3,000 credits
