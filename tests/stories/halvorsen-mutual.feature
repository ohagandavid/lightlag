Feature: Halvorsen Mutual
  When a ship is lost, a passing hauler picks up the escape pod and sets its captain down
  at the nearest port, and the insurer replaces the hull, for a deductible. Cargo and
  freight contracts are gone for good.

  Background:
    Given Amara Osei, a new captain in galaxy 21

  Scenario: Insurance puts a lost captain back at the nearest port
    Given Amara has 100,000 credits and 5 crates of raw ore
    And she has cast off from the capital
    When her ship is destroyed
    Then the insurer's offer comes up a couple of seconds later
    When she accepts the payout
    Then she is docked at the capital
    And her hold is empty
    And she flies a Wren Skiff with a sound hull

  Scenario: A captain who can't pay the deductible gets a used skiff
    Given Amara docks at the capital's O'Neill cylinder
    And she has 1,000,000 credits
    And she buys a Pelican Hauler at the shipyard
    And she has 1 credit
    And she has cast off from the capital
    When her ship is destroyed
    And she accepts the payout
    Then she flies a Wren Skiff
