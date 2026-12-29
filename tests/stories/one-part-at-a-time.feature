Feature: One part at a time
  The unit tests check the game's rules one part at a time. A unit test of the rules loads
  only its own part of the game, which is one folder under js/ and the folders that one builds
  on (js/README.md has the plan), into a bare JavaScript context with no page. So a failing
  test points at its own part, and nothing in the GUI can cause the failure or hide it. Only
  the unit tests of the GUI itself, and of the harness that loads the page, still load the
  whole page. Every check the unit tests made before is still made, and nothing about the
  game changes.

  Scenario: A test asks for a part of the game by name
    When a test asks the harness for the part "society"
    Then it is given js/core, js/catalog, js/galaxy, js/system, and js/society, in the page's order
    And nothing of js/flight, js/port, js/encyclopedia, js/render, js/gui, or js/main.js, and no page
    And a part the game does not have is refused, with the names of the parts it has

  Scenario: The unit tests of the rules load only the part they test
    Then these unit tests load these parts, and never the whole page
      | unit tests                 | what they check                                                                            | part         |
      | galaxy.test.js             | the galaxy creator: the same galaxy from the same seed, and its gates                      | galaxy       |
      | system.test.js             | the in-system map generator: suns, worlds, settlements, and gates                          | system       |
      | markets.test.js            | the price of every good at a station                                                       | flight       |
      | transit.test.js            | a gate transit from end to end, and its summary                                            | flight       |
      | difficulty.test.js         | what Easy, Medium, and Hard change: damage, raiders, insurance, and prices                 | port         |
      | encyclopedia.test.js       | the Encyclopedia Galactica: its entries, the names found in a text, the box, and the trail | encyclopedia |
      | plan-bound.test.js         | the 1 system a contract is bound for                                                       | society      |
      | plan-routes.test.js        | a route of up to 6 stops: plotting, adding, clearing, arrival days, and leaving the route  | flight       |
      | plan-from-the-dock.test.js | where the gate map opens, the offers it marks, and reaching and leaving a stop             | port         |
      | plan-entries.test.js       | "Show on the map" on an entry, and the trail given back when the map closes                | encyclopedia |
      | way-back.test.js           | the ways back, where the last hyperdrive jump left from, and the galley's warning          | flight       |

  Scenario: Only the unit tests of the GUI and of the harness load the whole page
    Then a file of unit tests loads the whole page only when its name begins with "gui-", or it is harness.test.js
    And the difficulty button, the pause on gate exit, and the sound button are each tested in such a file

  Scenario: The next session is told how
    Then tests/README.md says a unit test loads the part it is about, and the whole page only to test the GUI
