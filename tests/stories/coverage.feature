Feature: A full test run says how much of the game its tests ran
  So that code no test reaches is seen while the gap is still small, a full run ends with a
  coverage stage: the share of the game's code that the unit tests and stories ran, folder by
  folder, and the functions none of them ran. The game's code is every script index.html
  loads, leaving out comments and blank space. The processes that run the tests keep
  the record themselves, so no package is added. Measuring makes the stories about a quarter
  slower, so a quick run leaves it out unless asked. Photographs in a browser are not
  measured, so every run now stages the screens in jsdom, as a quick run always has, and the
  panels they open count. The stage reports; it never fails a run. These stories measure a
  made-up game of two folders (tests/fixtures/coverage/), run ./run-tests.sh on a single
  story, and ask the runner which stages a run would have ("--plan") instead of making a full
  run inside a story.

  Scenario: A folder's share is the part of its code that ran
    Given a made-up game with a hold and a bridge
    When its only test stows a sealed crate in the hold and weighs it
    Then the hold's share is more than half of its code and less than all of it
    And the bridge's share is 0%, because no test loaded it
    And the game's share is all the code that ran over all the code there is

  Scenario: The functions no test ran are named
    Given a made-up game with a hold and a bridge
    When its only test stows a sealed crate in the hold and weighs it
    Then the report names "jettison" in js/hold/crates.js as never run, with its line
    And it does not name "stow" or "weigh", which ran
    And js/hold/scales.js is short of 100%, because weighing a loose crate never ran

  Scenario: Comments and blank space are not code
    Given a made-up game with a hold and a bridge
    When a long comment is added to a function no test ran
    Then every share stays the same

  Scenario: Unit tests and stories add up, and each is shown alone
    Given a made-up game with a hold and a bridge
    When its unit test stows a crate and its story steers the bridge
    Then the report gives each folder's share for the unit tests alone, the stories alone, and all the tests together
    And the bridge's share is 0% for the unit tests alone and more than 0% for all the tests together

  Scenario: A quiet run adds one line, and the report has every script
    Given a run of the tests whose output is not a terminal, asked for coverage
    Then the output has one more line: "Coverage", the share of the game's code that ran, each folder's share in the order the page loads them, and how many functions never ran
    And tests/out/coverage.txt lists every script of the game with its share and its functions that never ran
    And tests/out/coverage.json holds the same numbers for other tools
    And the test runs that the stories start themselves are left out of the measure

  Scenario: A person at a terminal sees a table
    Given the coverage of the made-up game, reported in a terminal
    Then each folder has a row: its share for all the tests, its share for the unit tests alone, and its functions that never ran

  Scenario: A full run measures without being asked, and other runs only when asked
    Then a full run has a coverage stage
    And a "--quick" run has none
    And a "--quick --coverage" run has one
    And a "--no-coverage" run has none
    And a "--story news" run has none
    And a "--coverage --story news" run has one, marked as narrowed, because its shares cover only those stories
    And a "--shots" run has none, because photographs in a browser are not measured

  Scenario: A low share never fails a run
    Given a made-up game whose tests ran next to nothing
    When its coverage is reported
    Then the report says how little ran
    And the stage still passes
