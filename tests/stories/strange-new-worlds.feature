Feature: Strange new worlds
  Uninhabited worlds can be prospected, if the crew can survive the surface. Derelicts
  hold salvage, once. Some peoples live where a human can't breathe.

  Background:
    Given Amara Osei, a new captain in galaxy 21
    And she has cast off from the capital

  Scenario: Some worlds are too harsh to set foot on
    Given an uninhabited world of hazard 3 or 4 lies within eight jumps
    When Amara flies there and lands
    Then she cannot send a landing party
    When she lifts off, refits a Guild Pathfinder with an env-suit locker and a hardsuit bay, and lands again
    Then she can send a landing party
    And when the party comes back the world counts as surveyed

  Scenario: A derelict can be stripped only once
    Given a derelict drifts within eight jumps
    When Amara flies there and boards
    Then she finds money aboard
    When she casts off and boards it again
    Then there is nothing left to take

  Scenario: Some habitats can only be traded with through a cargo tether
    Given a settlement too harsh for Amara's crew lies within eight jumps
    And its people neither like nor dislike her
    When Amara flies there and docks
    Then she can only trade through a cargo tether
    And there is no cantina to visit
