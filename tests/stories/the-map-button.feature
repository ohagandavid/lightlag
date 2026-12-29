Feature: The map's view button
  The gate map has two views: the gate network close in, and the whole galaxy far out.
  The button at the top of the side panel names the view Tab will take her to, in sentence
  case with its key in square brackets, and it must never name the view she is already looking
  at, however she gets there.

  Scenario: The button names the other view, and the map's heading names this one
    Given Ines Okafor, a new captain in galaxy 5
    And she has cast off from the capital
    When she opens the map
    Then the map's heading reads "Gate network"
    And the view button reads "Whole galaxy [Tab]"
    When she glides out to the whole galaxy with Tab
    Then the view button reads "Gate network [Tab]"
    When she glides back in with the button
    Then the map's heading reads "Gate network"
    And the view button reads "Whole galaxy [Tab]"

  Scenario: Pressing Tab twice quickly turns the glide back
    Given Ines Okafor, a new captain in galaxy 5
    And she has cast off from the capital
    When she opens the map
    And she presses Tab twice, two frames apart
    Then the map glides back in to the gate network
    And the view button reads "Whole galaxy [Tab]"

  Scenario: The button keeps up with the wheel
    Given Ines Okafor, a new captain in galaxy 5
    And she has cast off from the capital
    When she opens the map and rolls the wheel out past halfway
    Then the view button reads "Gate network [Tab]"
    When she rolls the wheel back in to the gate network
    Then the view button reads "Whole galaxy [Tab]"
    When she presses Tab and, halfway out, rolls the wheel one notch
    Then the view button names the other view from where the map stopped

  Scenario: The button is right after closing the map mid-glide and after loading a save
    Given Ines Okafor, a new captain in galaxy 5
    And she has cast off from the capital, which saves the game
    When she opens the map, presses Tab and closes the map before the glide ends
    And she opens the map again
    Then the view button names the view Tab will take her to
    When she closes the map, loads the last save from the menu and opens the map again
    Then the view button names the view Tab will take her to
