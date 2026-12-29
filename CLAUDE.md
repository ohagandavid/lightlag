# Lightlag: working rules for Claude

Several Claude sessions may work on this repo at the same time. Every task follows
this workflow so they never collide.

## 0. The code has a plan: read it before adding to it

- [`js/README.md`](js/README.md) is the map of the code: a folder for each part of the game, what
  each may build on, and the catalogue every ship, item, celestial object, and crew role lives in.
  Read it before you add a script or a new kind of thing, and put the code where it says. A
  script may use only its own folder and the folders loaded before it; the game posts notices
  and never calls the GUI; the GUI holds no rules; no script is longer than 300 lines.
- `tests/stories/a-place-for-everything.feature` fails any run that breaks the plan.

## 1. One task = one git worktree + branch

- The main checkout is `/mnt/dump/lightlag`. Start each task in its own worktree beside it,
  on a new branch from `main`: `git worktree add ../lightlag-<task> -b <task> main` (or the
  EnterWorktree tool / `claude --worktree`), then work only inside that folder.
- Never edit files in another worktree or in `/mnt/dump/lightlag` itself unless the user
  asks: another session may own it. `git worktree list` shows what exists.
- Never use bare `git stash` / `git stash pop`: the stash is shared between worktrees.
  Set work aside with a WIP commit instead.

## 2. Test in Docker, not on the host

- Run tests only with `./docker-test.sh` (same options as `run-tests.sh`:
  `--quick`, `--soak`, `--shots`, `--only market,map`, `--story <regex>`, `--accept market`, `--coverage`). It builds the
  image from `.devcontainer/Dockerfile` on first use and mounts only the current
  worktree, with no network, so parallel worktrees can test at once. It photographs the
  screens in both Firefox (`tests/out/`) and Chromium (`tests/out/chromium/`);
  `SCREEN_BROWSER=firefox ./docker-test.sh ...` for just one while iterating on a look.
- `--quick` after each change (`--story <regex>` while working on one story); the full
  run (a few minutes) before every commit you hand back: it is the `test-runner`'s job
  (section 4). Exit code 0 = all passed. Output you run is quiet (totals and failures only);
  don't add `--verbose` unless a failure needs it. Screens are compared with approved
  baselines: an unchanged screen needs no look. For a changed one, open only
  `tests/out/diffs/<name>.png` (the changed area, before and after): describing it is the
  `screen-describer`'s job (section 4). If the change is meant,
  `./docker-test.sh --accept <name>` (accepts it in each browser). When a screen changed
  in both browsers, open only Firefox's diff; open `tests/out/chromium/diffs/<name>.png` only
  when Chromium alone changed. Look once at a new screen, then accept it.
  When many screens change at once (a shared look such as the starfield or a font), open one
  or two diffs and judge the rest from the `change` share and box in `tests/out/<name>.json`.
- The full run ends with a `Coverage` line: the share of the game's code that the unit tests and
  stories ran, folder by folder. It reports and never fails. After adding code, look in
  `tests/out/coverage.txt` for your scripts: it names each script's functions and lines that no test
  ran. `--coverage` adds the stage to a `--quick` or `--story` run (the stories run a quarter slower).
- New feature → add a story in `tests/stories/*.feature`, or a screen in
  `tests/stories/screens.feature` (see `tests/README.md`).
- A unit test (`tests/unit/`) loads only the part of the game it is about, with `part('port')`
  and no page. Only a test of the GUI itself loads the whole page, in a file named
  `gui-<subject>.test.js`; `tests/stories/one-part-at-a-time.feature` fails any other that does.
- If a tool is missing from the container, add it to `.devcontainer/Dockerfile`, and an
  npm package to `package.json` with `package-lock.json` (the image tag follows those
  files' hash, so it rebuilds automatically).
- **Look an API up before you guess at it.** The Context7 server (`.mcp.json`) has the
  documentation of the libraries in `package.json`, such as Cucumber, Playwright, and jsdom:
  find the library, then ask about the version `package.json` pins. What Lightlag's own code
  already shows needs no lookup. When you also have the tools of David's Context7 connector,
  use this server's, `mcp__context7__*`: only those run without a question. The rule
  `.claude/rules/context7.md` and the skill `context7-mcp` are Context7's own words and stay as
  they are; where they say something else, this file wins.
- **Signing in to Context7 is David's.** The server is Context7's own, and it answers only
  someone who has signed in. David does that once on each machine: open Lightlag in Claude Code,
  type `/mcp`, choose context7, then "Authenticate". On a machine without a browser: open
  Lightlag in Claude Code once, leave it, and run `claude mcp login context7` in its folder. The
  sign-in covers every project on that machine, and it can run out. Never sign in yourself, and
  never ask for a key or a password. Where nobody has signed in, Claude Code may offer you two
  tools that start it, `mcp__context7__authenticate` and
  `mcp__context7__complete_authentication`: leave them alone.
- **What a lookup sends.** Context7's service gets the library's name and your question, word
  for word, and David is not asked first. Lookups are made, and counted, under the account that
  signed in, and every session connects to Context7 when it starts, before anything is looked
  up. So keep the question general: none of Lightlag's code, no key or password, and nobody's
  name goes in it. The same holds for whatever other tools David has turned on at Context7, such
  as the one that sends it feedback. Nothing enforces that but you.
- **Switching Context7 off.** David moves `context7` from `enabledMcpjsonServers` to
  `disabledMcpjsonServers` in `.claude/settings.json`. Taking it out of the first list is not
  enough: a headless session connects to it anyway. The agents then work on without it.
- **No Context7 tools in your list?** Where nobody has signed in, or the sign-in has run out,
  say in one line that Context7 needs David to sign in, and work on. Say nothing when your
  `tools:` line leaves Context7 out, or when David has switched it off: you are meant to be
  without it. A cloud session that does not start the project's servers has Context7 only
  through the Context7 connector, which David connects once on claude.ai. Nobody can sign in
  from a cloud session. Without Context7, or when it does not answer, read the library where it
  is installed (`/opt/lightlag/node_modules` in the test container, or `node_modules/` after
  `npm ci`), or say that you are guessing. Never say an API was looked up when it was not.
- The design document: `./docker-test.sh node docs/make-design-doc.js` builds
  `docs/Lightlag-design.fodt` in the container from the last full run's screenshots and
  counts; then convert it on the host, where LibreOffice is:
  `soffice --headless --convert-to odt --outdir docs docs/Lightlag-design.fodt`.

## 3. Commit on the branch; ask before anything leaves the machine

- Commit finished, tested work on the task branch with the repo-local identity
  (already configured). Commit only your own task's files. The commit, the bundle, the
  artifact's files, and the push are the `shipper`'s job (section 4).
- Do not push, and do not merge into `main`, unless the user asks: pushing `main`
  deploys GitHub Pages. When asked to merge, merge the branch into `main`, re-run
  `./docker-test.sh` there, then remove the worktree (`git worktree remove`) and
  delete the branch.
- When republishing the game as an artifact, leave out `tests/`, `docs/`,
  `.devcontainer/`, `.claude/`, `.mcp.json`, `docker-test.sh`, and `CLAUDE.md`.

## 4. A model for every job

David has chosen a Claude model for each kind of work, and for some an effort level. The
session that owns the task coordinates it and hands the other jobs to the agents in
`.claude/agents/`. Each agent's file names its model and effort, so handing a job over is what
puts it on them.

| Job | Who does it | Model | Effort |
| --- | --- | --- | --- |
| Coordinating: the plan, the briefs, checking what comes back, merging, and talking to David | the session that owns the task | Opus 5.6, `claude-opus-5-6` | the session's |
| The story for a request, before any code | `story-writer` | Fable 5.2, `claude-fable-5-2` | the session's |
| The unit tests for the story's rules, before the code | `unit-tester` | Sonnet 5.5, `claude-sonnet-5-5` | the session's |
| Code generation: the game's code and the stories' steps | `coder` | Sonnet 5.5, `claude-sonnet-5-5` | the session's |
| Test runs: the full run and its report | `test-runner` | Haiku 5.5, `claude-haiku-5-5` | the session's |
| Describing changed screens from their diff pictures | `screen-describer` | Haiku 5.5, `claude-haiku-5-5` | low |
| The review of a branch before it is handed back | `reviewer` | Fable 5.2, `claude-fable-5-2` | low |
| Committing, bundling, gathering the artifact's files, and pushing | `shipper` | Haiku 5.5, `claude-haiku-5-5` | low |
| Game design: gameplay loops, player choices, and progression | `game-designer` | Fable 5.2, `claude-fable-5-2` | high |
| Playtesting: complete careers, pacing, and enjoyment | `playtester` | Sonnet 5.5, `claude-sonnet-5-5` | high |
| Economic review: prices, incentives, and production balance | `economist` | Fable 5.2, `claude-fable-5-2` | high |
| Science review: astronomy and physical plausibility | `science-reviewer` | Fable 5.2, `claude-fable-5-2` | high |
| Usability review: interfaces, accessibility, and information overload | `ux-reviewer` | Sonnet 5.5, `claude-sonnet-5-5` | high |
| Performance review: profiling and long-running careers | `performance-engineer` | Sonnet 5.5, `claude-sonnet-5-5` | high |
| Adversarial testing: exploits, saves, and progression edge cases | `adversarial-tester` | Fable 5.2, `claude-fable-5-2` | high |

- A task goes round in this order: story, David's OK, unit tests, code, full run, changed
  screens described, review, and then the commit. Start each agent by name with the Agent tool
  (`subagent_type: "coder"`). If a session does not offer an agent by name, start a
  general-purpose one with the `model` (`fable`, `sonnet`, or `haiku`) and the `effort` the
  table gives, and tell it to read this file and then follow `.claude/agents/<name>.md`.
- The seven specialists are advisory and called when relevant, not required stages of every
  task. The coordinator sends the `game-designer` a new or problematic gameplay loop before
  the story is written; calls the `economist` for trading, prices, rewards, or production, and
  the `science-reviewer` for astronomical or physical rules, before the story or during review
  as appropriate. After a playable build exists, call the `playtester` for changed player
  journeys and pacing, the `ux-reviewer` for interface or accessibility changes, the
  `performance-engineer` for suspected bottlenecks or scaling changes, and the
  `adversarial-tester` for changes to saves, progression, or exploitable rules. Use a bounded
  brief, with a seed or workload where appropriate. Only one agent at a time runs
  `./docker-test.sh` in a worktree, and none during the full run: they share `tests/out/`, and a
  narrowed run spoils the full run's records. These agents change nothing; they report
  evidence, uncertainty, and recommendations. Only the coordinator decides whether to act,
  sends any new story or change through the usual workflow, and asks David for approval where
  required. The mandatory task order above is unchanged.
- An agent has seen none of your conversation: it knows its own file and your brief. The brief
  gives the worktree, the branch and the commit it started from, the story's path, and what
  David said in his own words. Point at files instead of retyping them.
- Agents hand nothing on. Only the coordinator starts an agent, merges, publishes, accepts a
  changed screen, or asks David anything. The `unit-tester` and the `coder` run `--story` and
  `--quick` themselves while they work; the full run goes to the `test-runner`, and a failure
  it reports goes back to the `coder`.
- The `shipper` pushes only on David's word (section 3): put his own words asking for the push
  in its brief. It never forces a push, and it does not merge.
- A session already running on a job's model does that job itself instead of handing it over,
  except a job with an effort level of its own: that one always goes to its agent. No session
  changes its own model or effort to fit this table: the coordinator's are David's to set.
- To move a job to another model or effort, change the agent's file, this table, and the table
  in `tests/stories/a-model-for-every-job.feature` together: the story fails any run in which
  they differ.
