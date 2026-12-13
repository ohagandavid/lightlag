#!/usr/bin/env bash
# Lightlag test runner. ./docker-test.sh runs it in a container that has everything it needs;
# to run it directly you need node >= 20.19 and `npm ci` (and `npx playwright install firefox`
# for the screens).
#   ./run-tests.sh                    syntax, unit tests, stories, screens photographed in Firefox
#   ./run-tests.sh --quick            syntax, unit tests, stories (screens staged in jsdom, no pictures)
#   ./run-tests.sh --soak             also the long haul: 10 galaxies, 60 systems each
#   ./run-tests.sh --shots            the screens only
#   ./run-tests.sh --only market,map  just these screens
#   ./run-tests.sh --story <text>     just the stories whose scenario name matches <text> (a regex)
#   ./run-tests.sh --accept market,map  make the last run's pictures of these screens their baselines (all: every one)
#   --quiet / --verbose  only failures and one line of totals per stage, or every check. The default is
#                        verbose in a terminal and quiet otherwise (piped, or run by Claude)
# UNIT_TESTS="<files>" runs just these unit test files, even alongside --story.
# LIGHTLAG_OUT=<dir> writes the logs and reports there instead of tests/out (not the screens).
# Results: tests/out/ (unit.log, stories.html, screens.html, <screen>.png and .json, diffs/<screen>.png
# for screens that changed from their baselines, index.html contact sheet). Exit code 0 = all passed.
# Screens are compared with approved baselines in ../lightlag-baselines/<browser>/ (BASELINES=<dir>
# to move them); SCREEN_BROWSER=chromium photographs them in Chromium instead of Firefox.
set -u
cd "$(dirname "$0")"
ROOT=$PWD OUT=${LIGHTLAG_OUT:-$ROOT/tests/out}; export LIGHTLAG_OUT=$OUT
QUICK=0 SOAK=0 SHOTS_ONLY=0 ONLY="" STORY="" ACCEPT=""
QUIET=1; [ -t 1 ] && QUIET=0
while [ $# -gt 0 ]; do case $1 in
  --quick) QUICK=1 ;; --soak) SOAK=1 ;; --shots) SHOTS_ONLY=1 ;; --only) ONLY=$2; shift ;; --story) STORY=$2; shift ;; --accept) ACCEPT=$2; shift ;; --quiet) QUIET=1 ;; --verbose) QUIET=0 ;;
  -h|--help) sed -n '2,20p' "$0"; exit 0 ;; *) echo "unknown option $1"; exit 2 ;; esac; shift; done
[ -n "$ONLY" ] && SHOTS_ONLY=1
[ -n "$ACCEPT" ] && exec node tests/screens.js accept "$ACCEPT"
mkdir -p "$OUT"
B=$'\e[1m' G=$'\e[32m' R=$'\e[31m' Y=$'\e[33m' N=$'\e[0m'
[ -t 1 ] || { B= G= R= Y= N=; }
FAILS=()
step() { [ $QUIET = 1 ] || printf '\n%s== %s ==%s\n' "$B" "$1" "$N"; }
export LIGHTLAG_QUIET=$QUIET
CUKE=cucumber-js; [ -x node_modules/.bin/cucumber-js ] && CUKE=node_modules/.bin/cucumber-js
command -v "$CUKE" >/dev/null || { echo "${R}cucumber-js not found${N}: run npm ci, or use ./docker-test.sh"; exit 2; }

if [ $SHOTS_ONLY = 0 ]; then
  step "Syntax"
  ok=1; for f in js/*.js tests/*.js tests/unit/*.js tests/stories/*.js tests/stories/*/*.js tests/fixtures/*/*.js cucumber.js docs/*.js; do
    node --check "$f" 2>"$OUT/syntax.err" || { ok=0; echo "${R}FAIL${N} $f"; cat "$OUT/syntax.err"; FAILS+=("syntax: $f"); }
  done; n=$(ls js/*.js tests/*.js tests/unit/*.js tests/stories/*.js tests/stories/*/*.js tests/fixtures/*/*.js cucumber.js docs/*.js | wc -l)
  if [ $ok = 1 ]; then if [ $QUIET = 1 ]; then echo "Syntax: ${G}ok${N}, all $n scripts parse"; else echo "${G}ok${N} all scripts parse"; fi; fi
  # every script the page loads must exist
  for s in $(grep -o 'src="js/[^"]*"' index.html | cut -d'"' -f2); do [ -f "$s" ] || { echo "${R}FAIL${N} index.html loads missing $s"; FAILS+=("missing $s"); }; done

  if [ -z "$STORY" ] || [ -n "${UNIT_TESTS:-}" ]; then
    step "Unit tests"
    node --test --test-reporter=spec ${UNIT_TESTS:-tests/unit/*.js} >"$OUT/unit.log" 2>&1; rc=$?
    if [ $QUIET = 1 ]; then
      echo "Unit tests: $(grep -oE '^ℹ pass [0-9]+' "$OUT/unit.log" | grep -oE '[0-9]+') passed, $(grep -oE '^ℹ fail [0-9]+' "$OUT/unit.log" | grep -oE '[0-9]+') failed (every test: tests/out/unit.log)"
    else grep -E '^[[:space:]]*(✔|✖)' "$OUT/unit.log" | grep -v 'failing tests' | sed -E 's/ \([0-9.]+ms\)$//' | awk '!seen[$0]++' \
      | sed -e "s/✔/${G}✔${N}/" -e "s/✖/${R}✖${N}/"; fi
    if [ $rc != 0 ]; then
      FAILS+=("unit tests")
      echo; echo "${R}Failure details${N} (full log: tests/out/unit.log):"
      sed -n '/failing tests:/,$p' "$OUT/unit.log" | grep -vE '^\s+at (node:|async |Test\.|process\.|new Promise)' | head -60
    fi
  fi

  step "Stories"
  # a full run photographs the screens in Firefox below, so here they run only in a quick run
  tags='not @long'; [ $QUICK = 0 ] && [ -z "$STORY" ] && tags='not @long and not @screen'
  args=(--profile stories --tags "$tags"); [ -n "$STORY" ] && args+=(--name "$STORY")
  LIGHTLAG_STAGE=Stories "$CUKE" "${args[@]}" || FAILS+=("stories (report: tests/out/stories.html)")
  if [ $SOAK = 1 ]; then
    step "The long haul"
    LIGHTLAG_STAGE="The long haul" "$CUKE" --profile soak || FAILS+=("the long haul (report: tests/out/soak.html)")
  fi
fi

if [ $QUICK = 0 ] && [ -z "$STORY" ]; then
  step "Screens"
  BROWSER=${SCREEN_BROWSER:-firefox}
  if [ "$BROWSER" = firefox ] && ! node -e "process.exit(require('fs').existsSync(require('playwright').firefox.executablePath()) ? 0 : 1)" 2>/dev/null; then
    echo "${Y}skipped${N}: needs Playwright's Firefox (npx playwright install firefox, or use ./docker-test.sh, or SCREEN_BROWSER=chromium)"
  else
    names=$(grep -oE '^ +@[a-z0-9-]+' tests/stories/screens.feature | tr -d ' @')
    tags='@screen'
    if [ -n "$ONLY" ]; then names=$(echo "$ONLY" | tr , ' '); tags="@screen and ($(echo "$ONLY" | sed -e 's/[a-z0-9-]*/@&/g' -e 's/,/ or /g'))"; fi
    for n in $names; do rm -f "$OUT/$n.png" "$OUT/$n.json"; done
    LIGHTLAG_STAGE=Screens "$CUKE" --profile screens --tags "$tags" || FAILS+=("screens (report: tests/out/screens.html)")
    # contact sheet of every photograph: changed screens first
    node tests/screens.js sheet >"$OUT/index.html"
    changed=$(grep -l '"baseline": "changed"' "$OUT"/*.json 2>/dev/null | wc -l); new=$(grep -l '"baseline": "new"' "$OUT"/*.json 2>/dev/null | wc -l)
    if [ $QUIET = 1 ]; then
      [ $((changed + new)) = 0 ] || echo "Baselines: ${changed} changed (tests/out/diffs/), ${new} new; accept with --accept <name,name|all>"
    else
      echo "Baselines: ${changed} changed (pictures in tests/out/diffs/), ${new} new; accept with --accept <name,name|all>"
      echo "Contact sheet: file://$OUT/index.html"
    fi
  fi
fi

step "Result"
[ $QUIET = 1 ] && [ ${#FAILS[@]} != 0 ] && echo
if [ ${#FAILS[@]} = 0 ]; then echo "${G}${B}ALL PASSED${N}"; exit 0; fi
echo "${R}${B}${#FAILS[@]} FAILED:${N}"; printf '  - %s\n' "${FAILS[@]}"; exit 1
