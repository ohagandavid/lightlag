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
# Results: tests/out/ (unit.log, stories.html, screens.html, <screen>.png and .json, index.html
# contact sheet). Exit code 0 = all passed.
set -u
cd "$(dirname "$0")"
ROOT=$PWD OUT=$ROOT/tests/out
QUICK=0 SOAK=0 SHOTS_ONLY=0 ONLY="" STORY=""
while [ $# -gt 0 ]; do case $1 in
  --quick) QUICK=1 ;; --soak) SOAK=1 ;; --shots) SHOTS_ONLY=1 ;; --only) ONLY=$2; shift ;; --story) STORY=$2; shift ;;
  -h|--help) sed -n '2,12p' "$0"; exit 0 ;; *) echo "unknown option $1"; exit 2 ;; esac; shift; done
[ -n "$ONLY" ] && SHOTS_ONLY=1
mkdir -p "$OUT"
B=$'\e[1m' G=$'\e[32m' R=$'\e[31m' Y=$'\e[33m' N=$'\e[0m'
[ -t 1 ] || { B= G= R= Y= N=; }
FAILS=()
step() { printf '\n%s== %s ==%s\n' "$B" "$1" "$N"; }
CUKE=cucumber-js; [ -x node_modules/.bin/cucumber-js ] && CUKE=node_modules/.bin/cucumber-js
command -v "$CUKE" >/dev/null || { echo "${R}cucumber-js not found${N}: run npm ci, or use ./docker-test.sh"; exit 2; }

if [ $SHOTS_ONLY = 0 ]; then
  step "Syntax"
  ok=1; for f in js/*.js tests/*.js tests/unit/*.js tests/stories/*.js tests/stories/*/*.js cucumber.js docs/*.js; do
    node --check "$f" 2>"$OUT/syntax.err" || { ok=0; echo "${R}FAIL${N} $f"; cat "$OUT/syntax.err"; FAILS+=("syntax: $f"); }
  done; [ $ok = 1 ] && echo "${G}ok${N} all scripts parse"
  # every script the page loads must exist
  for s in $(grep -o 'src="js/[^"]*"' index.html | cut -d'"' -f2); do [ -f "$s" ] || { echo "${R}FAIL${N} index.html loads missing $s"; FAILS+=("missing $s"); }; done

  if [ -z "$STORY" ]; then
    step "Unit tests"
    node --test --test-reporter=spec tests/unit/ >"$OUT/unit.log" 2>&1; rc=$?
    grep -E '^[[:space:]]*(✔|✖)' "$OUT/unit.log" | grep -v 'failing tests' | sed -E 's/ \([0-9.]+ms\)$//' | awk '!seen[$0]++' \
      | sed -e "s/✔/${G}✔${N}/" -e "s/✖/${R}✖${N}/"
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
  "$CUKE" "${args[@]}" || FAILS+=("stories (report: tests/out/stories.html)")
  if [ $SOAK = 1 ]; then
    step "The long haul"
    "$CUKE" --profile soak || FAILS+=("the long haul (report: tests/out/soak.html)")
  fi
fi

if [ $QUICK = 0 ] && [ -z "$STORY" ]; then
  step "Screens"
  if ! node -e "process.exit(require('fs').existsSync(require('playwright').firefox.executablePath()) ? 0 : 1)" 2>/dev/null; then
    echo "${Y}skipped${N}: needs Playwright's Firefox (npx playwright install firefox, or use ./docker-test.sh)"
  else
    names=$(grep -oE '^ +@[a-z0-9-]+' tests/stories/screens.feature | tr -d ' @')
    tags='@screen'
    if [ -n "$ONLY" ]; then names=$(echo "$ONLY" | tr , ' '); tags="@screen and ($(echo "$ONLY" | sed -e 's/[a-z0-9-]*/@&/g' -e 's/,/ or /g'))"; fi
    for n in $names; do rm -f "$OUT/$n.png" "$OUT/$n.json"; done
    "$CUKE" --profile screens --tags "$tags" || FAILS+=("screens (report: tests/out/screens.html)")
    # contact sheet of every photograph, in the order of screens.feature
    node - "$OUT" tests/stories/screens.feature >"$OUT/index.html" <<'EOF'
const fs = require('fs'), path = require('path'), [out, feature] = process.argv.slice(2);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const names = [...fs.readFileSync(feature, 'utf8').matchAll(/^ +@([a-z0-9-]+)/gm)].map(m => m[1]);
const figs = names.filter(n => fs.existsSync(path.join(out, n + '.json'))).map(n => {
  const r = JSON.parse(fs.readFileSync(path.join(out, n + '.json'), 'utf8'));
  return `<figure class=${r.ok ? 'ok' : 'bad'}><a href="${n}.png"><img src="${n}.png" loading=lazy></a><figcaption><b>${n}</b> ${esc(r.scenario)} (${r.width}×${r.height})${r.problems.map(p => `<br>${esc(p)}`).join('')}</figcaption></figure>`;
});
console.log(`<!DOCTYPE html><meta charset=utf-8><title>Lightlag screens</title>
<style>body{background:#0b0d18;color:#dde;font:15px system-ui;margin:20px}figure{display:inline-block;margin:8px;width:460px;vertical-align:top}
img{width:100%;border:3px solid #2a3;border-radius:6px}.bad img{border-color:#e33}.bad figcaption{color:#f88}figcaption{font-size:13px}</style>
<h1>Lightlag screens</h1><p>${new Date().toString()}. Green border: the scenario passed. Red: it failed. Click a picture to open it full size.</p>
${figs.join('\n')}`);
EOF
    echo "Contact sheet: file://$OUT/index.html"
  fi
fi

step "Result"
if [ ${#FAILS[@]} = 0 ]; then echo "${G}${B}ALL PASSED${N}"; exit 0; fi
echo "${R}${B}${#FAILS[@]} FAILED:${N}"; printf '  - %s\n' "${FAILS[@]}"; exit 1
