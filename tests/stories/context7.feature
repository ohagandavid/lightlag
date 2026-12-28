Feature: Looking a library up before guessing
  Lightlag's tests are written against Cucumber, Playwright, and jsdom, and an agent that
  misremembers one of them finds out only when a run fails. Context7 is a documentation
  server: an agent finds a library, then asks its documentation a question. Lightlag now
  names Context7's own server (https://mcp.context7.com/mcp/oauth, as David's other projects
  do; the context7-sign-in story has the sign-in), lets a
  lookup run without a question to David, and says in CLAUDE.md when to look something up,
  what a lookup sends, how to switch it off, and what a session without it does.

  Nothing about the game changes, and the published game leaves the new file out. The story
  adds no rule to the game, so it brings no unit test of a rule: its own steps read the files.

  Scenario: Lightlag uses Context7, and a lookup asks David nothing
    Then .mcp.json names Context7's own server, https://mcp.context7.com/mcp/oauth, with no key in it, and starts no copy on the machine
    And .claude/settings.json enables it and allows its tools, and holds nothing else

  Scenario: CLAUDE.md says when to look something up, and what a lookup sends
    Then CLAUDE.md says to look an API up before guessing at it, for the libraries and versions in package.json, and names Cucumber, Playwright, and jsdom
    And it says a lookup sends Context7's service the library's name and the question, word for word
    And it has the agent keep the question general: none of Lightlag's code, no key or password, and nobody's name goes in it

  Scenario: CLAUDE.md says how to be without it
    Then CLAUDE.md says to switch Context7 off by moving it from the settings' enabled servers to their disabled servers
    And it says a cloud session that does not start the project's servers has Context7 only through the Context7 connector, which David connects once on claude.ai
    And it has a session without Context7 read the library where it is installed, or say that it is guessing

  Scenario: No agent's file changes
    Then the coder, the unit-tester, and the story-writer still have no tools line, so they have Context7 whenever their session does
    And the test-runner, the screen-describer, the reviewer, and the shipper still have the tools they had, and Context7 is not among them

  Scenario: The published game leaves Context7 out
    Then CLAUDE.md says to leave .mcp.json out when the game is republished as an artifact
    And it still says to leave .claude/ out, where the new settings are
