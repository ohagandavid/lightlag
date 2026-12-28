Feature: A model for every job
  David has chosen a Claude model for each kind of work on Lightlag, and for some an effort
  level. The session that owns a task coordinates it on Claude Opus 5.5 and hands the other
  jobs out: the story and the review to Claude Fable 5.2, the unit tests and the code to Claude
  Sonnet 5.5, and the test runs, the describing of changed screens, and the handling at the end
  (the commit, the bundle, the artifact's files, and the push) to Claude Haiku 5.5. The review,
  the screens, and the handling run at low effort. Each job has an agent, a file in
  .claude/agents/ that names its model and effort, so handing a job over is what puts it on
  them. CLAUDE.md lists the same jobs, models, and efforts for the session that hands them out,
  and the two are checked against each other and against the table below, so a job cannot be
  moved in one place and not the others. The agents that only look (the test runner, the
  screen describer, and the reviewer) are given no tool for editing a file and are told to
  change nothing, and the one that pushes does so only on David's word.

  Seven advisory specialists also have jobs: game design, playtesting, economic review,
  science review, usability review, performance review, and adversarial testing. The coordinator
  calls them when the task warrants their expertise; they are not mandatory stages and they
  change nothing. Their tools are explicitly limited to reading, with Bash only for the four
  specialists who need to play or measure the game through the approved Docker workflow.

  docker-test.sh now hands the container the UNIT_TESTS and RULES_EDIT settings, so one file of
  unit tests can be run there, as tests/README.md has always said, and a rule's number can be
  changed for a run there too.

  Nothing about the game changes, and the published game leaves the agents out. The story adds
  no rule to the game, so it brings no unit test of a rule: its own steps read the files.

  Background:
    Given these jobs, each with its agent, its model, and its effort
      | job                                                               | agent            | model             | effort        |
      | The story for a request, before any code                          | story-writer     | claude-fable-5-2  | the session's |
      | The unit tests for the story's rules, before the code             | unit-tester      | claude-sonnet-5-5 | the session's |
      | Code generation: the game's code and the stories' steps           | coder            | claude-sonnet-5-5 | the session's |
      | Test runs: the full run and its report                            | test-runner      | claude-haiku-5-5  | the session's |
      | Describing changed screens from their diff pictures               | screen-describer | claude-haiku-5-5  | low           |
      | The review of a branch before it is handed back                   | reviewer         | claude-fable-5-2  | low           |
      | Committing, bundling, gathering the artifact's files, and pushing | shipper          | claude-haiku-5-5  | low           |
      | Game design: gameplay loops, player choices, and progression | game-designer | claude-fable-5-2 | high |
      | Playtesting: complete careers, pacing, and enjoyment | playtester | claude-sonnet-5-5 | high |
      | Economic review: prices, incentives, and production balance | economist | claude-fable-5-2 | high |
      | Science review: astronomy and physical plausibility | science-reviewer | claude-fable-5-2 | high |
      | Usability review: interfaces, accessibility, and information overload | ux-reviewer | claude-sonnet-5-5 | high |
      | Performance review: profiling and long-running careers | performance-engineer | claude-sonnet-5-5 | high |
      | Adversarial testing: exploits, saves, and progression edge cases | adversarial-tester | claude-fable-5-2 | high |

  Scenario: Each job has an agent, and each agent has its model and effort
    Then .claude/agents/ holds an agent for each of these jobs, and no others
    And each agent's file names the model and the effort its job has here
    And each agent's file says when to hand it work, what it is given, and what it hands back

  Scenario: CLAUDE.md lists the same jobs, models, and efforts
    Then CLAUDE.md lists each of these jobs in the same words, beside its agent, its model, and its effort
    And it says the session that owns the task coordinates it, on claude-opus-5-5
    And it says the order a task goes round in: story, unit tests, code, full run, changed screens, review, and commit

  Scenario: The agents that only look are given no tool for editing a file
    Then the test-runner, the screen-describer, and the reviewer have no tool that edits or writes a file
    And the test-runner's file says it accepts no changed screen and mends no failing test
    And the screen-describer has no tool that runs a command, so it can accept no screen

  Scenario: The seven advisory specialists change nothing
    Then the game-designer, playtester, economist, science-reviewer, ux-reviewer, performance-engineer, and adversarial-tester have no tool that edits or writes a file
    And the advisory specialists have only their approved tools and say to change nothing
    And CLAUDE.md says the specialists are advisory and called when relevant

  Scenario: The shipper pushes only on David's word
    Then the shipper's file says it pushes only when its brief quotes David asking for the push
    And it says it never forces a push, and does not merge
    And CLAUDE.md says the same of the shipper

  Scenario: A job moved in one place only is caught
    Given a copy of the agents in which the coder's file names claude-haiku-5-5
    When the copy is checked against CLAUDE.md
    Then the check fails, naming the coder, claude-haiku-5-5, and claude-sonnet-5-5
    And a reviewer whose file has lost its low effort is caught by name
    And an agent with no row in CLAUDE.md, and a row with no agent, are each caught by name
    And an agent listed twice in CLAUDE.md, and a model whose name and id disagree there, are each caught by name

  Scenario: The published game leaves the agents out
    Then CLAUDE.md says to leave .claude/ out when the game is republished as an artifact

  Scenario: One file of unit tests can be run in the container
    Then docker-test.sh hands the container UNIT_TESTS and RULES_EDIT, beside the settings it already handed on
