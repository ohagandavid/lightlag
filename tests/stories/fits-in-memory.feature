Feature: One full test run fits on a small computer
  A full run used to need more memory than a computer with 8 GB has to spare. Its story
  workers each grew to about 2 GB and died halfway, and the few stories that start a test run
  of their own ran out of time. Now "./docker-test.sh" with no options finishes there, in
  one go. No story, unit test, or screen is left out, coverage says exactly what it said
  before, and nothing about the game changes.

  The rules:
    1. Each worker that plays the stories may fill 700 MB of memory with the game, and tidies
       up when it gets there, where Node let it reach about 2 GB.
    2. In a run that measures coverage, a worker that has played 10 pages or more since it
       last wrote its record writes the record out before its next story, and forgets it.
    3. Every share, and every function and line that never ran, is the same as if each worker
       had kept its whole record to the end.
    4. A test run, or any other program, that a story starts has 3 minutes to finish, where it
       had 50 seconds or less.
    5. A step of a screen photographed in a browser has 3 minutes, where it had 1. Every other
       step still has 1, so a story that hangs is still soon found.
    6. The syntax stage reads every script in one go, instead of starting Node afresh for each,
       and still names every script that doesn't parse, with its line and its error.

  Scenario: A worker keeps to its share of the memory
    Given a run of the tests
    When a worker starts on the stories
    Then it may fill 700 MB of memory with the game, and no more

  Scenario: A worker that measures forgets what it has written down
    Given a worker that measures coverage as it plays
    When it has played 30 pages of the game
    Then it has written its record out at least twice
    And it holds at most 60 MB more than it held after 10 pages

  Scenario: Coverage says what it always said
    Given two workers that play the same 20 pages of the game
    And one writes its record out as it goes, and the other keeps it all to the end
    When the coverage of each is reported
    Then every script has the same share in both reports
    And both name the same functions that never ran, and the same lines

  Scenario: A page is never cut off halfway through its story
    Given a worker that measures coverage as it plays
    When one story plays 12 pages
    Then the record is written out only after that story ends

  Scenario: A story that starts a test run waits for it on a slow computer
    Then every program that a story starts has 3 minutes to finish
    And a step of a screen in a browser has 3 minutes
    And every other step has 1 minute, unless the step names a longer time itself

  Scenario: A script that doesn't parse is still named
    Given two scripts that don't parse among some that do
    When the syntax stage reads them
    Then it names both, each with its line and its error
    And the run fails

  Scenario: The scripts are read in one go
    When the syntax stage reads every script of the game and its tests
    Then it says how many scripts parse, as before
    And it has started Node once
