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
  run (a few minutes) before every commit you hand back. Exit code 0 = all passed. Output you
  run is quiet (totals and failures only); don't add `--verbose` unless a failure needs it. Screens are
  compared with approved baselines: an unchanged screen needs no look. For a changed one, open
  only `tests/out/diffs/<name>.png` (the changed area, before and after); if the change is
  meant, `./docker-test.sh --accept <name>` (accepts it in each browser). When a screen changed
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
- The design document: `./docker-test.sh node docs/make-design-doc.js` builds
  `docs/Lightlag-design.fodt` in the container from the last full run's screenshots and
  counts; then convert it on the host, where LibreOffice is:
  `soffice --headless --convert-to odt --outdir docs docs/Lightlag-design.fodt`.

## 3. Commit on the branch; ask before anything leaves the machine

- Commit finished, tested work on the task branch with the repo-local identity
  (already configured). Commit only your own task's files.
- Do not push, and do not merge into `main`, unless the user asks: pushing `main`
  deploys GitHub Pages. When asked to merge, merge the branch into `main`, re-run
  `./docker-test.sh` there, then remove the worktree (`git worktree remove`) and
  delete the branch.
- When republishing the game as an artifact, leave out `tests/`, `docs/`,
  `.devcontainer/`, `docker-test.sh` and `CLAUDE.md`.
