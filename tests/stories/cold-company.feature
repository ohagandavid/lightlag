Feature: Cold company
  A few frozen rogue planets drift between the stars with no sun to warm them, and a
  cold-loving people lives under the ice of some of them. Their gates are the only way
  in. They will meet a stranger only aboard a ship big enough to chill a hall for them:
  a large-class hull.

  Background:
    Given Mireille Okafor, a new captain in galaxy 21
    And she carries plenty of food
    And she has cast off from the capital

  Scenario: Every hull belongs to a size class
    When she looks over the hulls at the shipyard
    Then each hull is listed as light, medium or large
    And the Atlas Freighter is large-class

  Scenario: Some rogue planets are home to cold aliens
    Given a rogue planet with a cold-loving people lies within twelve jumps
    Then the planet has no star
    And its settlement belongs to a species at home on frozen worlds

  Scenario: A small ship is greeted but not received
    Given a rogue planet with a cold-loving people lies within twelve jumps
    When Mireille travels there gate by gate in her Wren Skiff and docks
    Then the cold aliens greet her
    But they decline to meet her, because her ship is too small to host them

  Scenario: A large-class ship meets the cold aliens
    Given a rogue planet with a cold-loving people lies within twelve jumps
    And Mireille flies an Atlas Freighter, a large-class ship
    When she travels there gate by gate and docks
    Then she arrives only after the gate days have passed
    And she can host the cold aliens aboard
    When she hosts them in a chilled hold
    Then she has met them, and her encyclopedia records the meeting
    And their people think better of her
    And she is paid for the first-contact data
    When she hosts them again
    Then nothing more is gained: they have already met her
