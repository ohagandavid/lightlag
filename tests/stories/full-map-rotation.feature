Feature: Full 3D rotation of the map
  The gate map and the whole-galaxy view turn freely in three dimensions about the captain's
  own system. Nothing stops the turn: the map can be tipped right over and seen from below
  the galactic plane as well as from above, and rolled about the line of sight. Every turn
  follows the screen, the way a trackball does: dragging right always swings the near side
  of the map to the right, even when the map is upside down.

  Background:
    Given Ines Okafor, a new captain in galaxy 5
    And she has cast off from the capital
    And she has opened the map

  Scenario: Tipping the map right over, close in and far out
    When she drags the map downwards, again and again
    Then it turns right over the top, past edge-on, and on until it is upside down
    And it comes back the right way up after a full turn
    When she glides out to the whole galaxy and does the same
    Then the galaxy turns right over in the same way

  Scenario: The map always turns about her own system
    When she turns the map every way, with the mouse and with the keys, close in and far out
    Then her own system stays at the centre of the map
    And the galactic core keeps its orange crosshair throughout

  Scenario: Turning follows the screen, even upside down
    Given she has tipped the map upside down
    When she drags right
    Then the near side of the map swings to the right on the screen

  Scenario: Keys turn the map on every axis
    When she holds the up and down arrows (or W and S)
    Then the map tips toward her and away from her, without stopping
    When she holds the left and right arrows (or A and D)
    Then it turns left and right
    When she holds Q and E
    Then it rolls anticlockwise and clockwise about her own system

  Scenario: Home levels the map again
    Given she has turned and rolled the map every which way
    When she presses Home
    Then the map is back at its starting view, the galactic plane level below her
