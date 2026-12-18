Feature: A model for every job
  David has chosen a Claude model for each kind of work on Lightlag. The session that owns a
  task coordinates it on Claude Opus 5.5 and hands the other jobs out: the story and the review
  to Claude Fable 5.2, the unit tests and the code to Claude Sonnet 5.5, and the test runs to
  Claude Haiku 5.5. Each job has an agent, a file in .claude/agents/ that names its model, so
  handing a job over is what puts it on that model. CLAUDE.md lists the same jobs and models
  for the session that hands them out, and the two are checked against each other, so a job
  cannot be moved to another model in one place and not the other. The two agents that only
  look, the test runner and the reviewer, are given no tool that changes a file.

  Nothing about the game changes, and the published game leaves the agents out. The story adds
  no rule to the game, so it brings no unit test of a rule: its own steps read the files.

  Scenario: Each job has an agent, and each agent has its model
    Then .claude/agents/ holds these agents, and no others
      | agent        | job                                                | model             |
      | story-writer | writes the story for a request, before any code    | claude-fable-5-2  |
      | unit-tester  | writes the unit tests for the story's rules        | claude-sonnet-5-5 |
      | coder        | writes the game's code and the stories' steps      | claude-sonnet-5-5 |
      | test-runner  | runs the tests and reports the totals and failures | claude-haiku-5-5  |
      | reviewer     | reviews a branch before it is handed back          | claude-fable-5-2  |
    And each agent's file says when to hand it work, what it is given, and what it hands back

  Scenario: CLAUDE.md lists the same jobs and the same models
    Then CLAUDE.md lists every agent beside the model its file names
    And it says the session that owns the task coordinates it, on claude-opus-5-5
    And it says the order a task goes round in: story, unit tests, code, full run, and review

  Scenario: The agents that only look cannot change a file
    Then the test-runner and the reviewer have no tool that edits or writes a file
    And the test-runner's file says it accepts no changed screen and mends no failing test

  Scenario: A job moved to another model in one place only is caught
    Given a copy of the agents in which the coder's file names claude-haiku-5-5
    When the copy is checked against CLAUDE.md
    Then the check fails, naming the coder, claude-haiku-5-5, and claude-sonnet-5-5
    And an agent with no row in CLAUDE.md, and a row with no agent, are each caught by name

  Scenario: The published game leaves the agents out
    Then CLAUDE.md says to leave .claude/ out when the game is republished as an artifact
