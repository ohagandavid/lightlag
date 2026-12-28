Feature: Background news across the galaxy
  A captain who has never visited a system should find a history there.
  The galaxy does not simulate every star: its regional history is reconstructed
  from its seed and calendar, and news still travels at the normal lightlag.

  Background:
    Given Tomas Reyes, a new captain in galaxy 21

  Scenario: Background news exists before the captain visits its source
    When an unvisited system's background incident is reconstructed
    Then its background incident is unchanged when the captain and the cache change
    And no unobserved background report was added to the captain's news

  Scenario: Background news stays within a fixed work budget
    When the background news feed is refreshed on day 1000000
    Then the background news feed stays within its source, epoch, and cache limits
    And refreshing the background news feed again adds no duplicate reports
