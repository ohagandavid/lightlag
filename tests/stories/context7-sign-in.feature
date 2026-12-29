Feature: Library lookups go through Context7's own server, signed in to David's account
  Context7's get-started page has Claude Code use the server that Context7 runs, signed in to
  David's account, with a rule and a skill that say when and how to look something up. Lightlag
  starts a copy of that server on the machine instead (@upstash/context7-mcp 4.9.15), signed
  in to nothing and with a smaller allowance.
  Now Lightlag is set up as the page says, as David's other projects are. David signs in once
  on a machine, and every project there shares that sign-in. There is no copy to fall back on:
  where nobody has signed in, or the sign-in has run out, there are no lookups, and the session
  says so and works on without them.
  The lines about a pinned version in the context7 story change to match. That story still
  holds the settings, the agents' files, how to switch Context7 off, and what the published
  game leaves out, none of which changes.

  Nothing about the game changes, so there is no screen to show. The story adds no rule to the
  game, so it brings no unit test of a rule: its own steps read the files.

  Scenario: Lightlag uses Context7's own server
    Then .mcp.json names Context7's own server, https://mcp.context7.com/mcp/oauth, with no key in it, and starts no copy on the machine
    And it is the only server there
    And the rule and the skill that Context7's setup writes for Claude Code are in the project, word for word
    And .claude/settings.json enables it and allows its tools, and holds nothing else

  Scenario: David signs in once on a machine
    Then CLAUDE.md says how: open Lightlag in Claude Code, type "/mcp", choose context7, then "Authenticate"
    And it gives "claude mcp login context7" for a machine without a browser
    And it says that the sign-in covers every project on that machine, and that it can run out
    And it leaves the sign-in to David: no agent signs in, or asks for a key or a password

  Scenario: A session that is not signed in says so and works on
    Then CLAUDE.md has it say in one line that Context7 needs David to sign in, and then read the library where it is installed, or say that it is guessing
    And a cloud session still has Context7 only through David's connector, because nobody can sign in there

  Scenario: What Context7 gets is said
    Then CLAUDE.md says that lookups are made, and counted, under the account that signed in
    And that every session connects to Context7 when it starts, before anything is looked up
    And the rule to keep a question general also holds for whatever other tools David has turned on at Context7, such as the one that sends it feedback
