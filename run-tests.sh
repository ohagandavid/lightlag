#!/usr/bin/env bash
# Lightlag test runner. Needs node (>= 18) and, for screenshots, firefox + python3.
#   ./run-tests.sh            syntax + logic tests + screenshot checks
#   ./run-tests.sh --quick    syntax + logic tests only (a few seconds)
#   ./run-tests.sh --soak     also a long randomized soak over 10 galaxies
#   ./run-tests.sh --shots    screenshot checks only
#   ./run-tests.sh --only market,map   just these screenshot scenarios
# Results: tests/out/ (unit.log, *.png, index.html contact sheet). Exit code 0 = all passed.
set -u
cd "$(dirname "$0")"
ROOT=$PWD OUT=$ROOT/tests/out
QUICK=0 SOAK=0 SHOTS_ONLY=0 ONLY=""
while [ $# -gt 0 ]; do case $1 in
  --quick) QUICK=1 ;; --soak) SOAK=1 ;; --shots) SHOTS_ONLY=1 ;; --only) ONLY=$2; shift ;;
  -h|--help) sed -n '2,9p' "$0"; exit 0 ;; *) echo "unknown option $1"; exit 2 ;; esac; shift; done
mkdir -p "$OUT"
B=$'\e[1m' G=$'\e[32m' R=$'\e[31m' Y=$'\e[33m' N=$'\e[0m'
[ -t 1 ] || { B= G= R= Y= N=; }
FAILS=()
step() { printf '\n%s== %s ==%s\n' "$B" "$1" "$N"; }

if [ $SHOTS_ONLY = 0 ]; then
  step "Syntax"
  ok=1; for f in js/*.js tests/*.js tests/unit/*.js tests/visual/*.js; do
    node --check "$f" 2>"$OUT/syntax.err" || { ok=0; echo "${R}FAIL${N} $f"; cat "$OUT/syntax.err"; FAILS+=("syntax: $f"); }
  done; [ $ok = 1 ] && echo "${G}ok${N} all scripts parse"
  # every script the page loads must exist
  for s in $(grep -o 'src="js/[^"]*"' index.html | cut -d'"' -f2); do [ -f "$s" ] || { echo "${R}FAIL${N} index.html loads missing $s"; FAILS+=("missing $s"); }; done

  step "Logic tests"
  export SOAK_SEEDS=${SOAK_SEEDS:-1,2,3} SOAK_JUMPS=${SOAK_JUMPS:-25}
  [ $SOAK = 1 ] && export SOAK_SEEDS=1,2,3,4,5,6,7,8,9,10 SOAK_JUMPS=60
  node --test --test-reporter=spec tests/unit/ >"$OUT/unit.log" 2>&1; rc=$?
  grep -E '^[[:space:]]*(✔|✖)' "$OUT/unit.log" | grep -v 'failing tests' | sed -E 's/ \([0-9.]+ms\)$//' | awk '!seen[$0]++' \
    | sed -e "s/✔/${G}✔${N}/" -e "s/✖/${R}✖${N}/"
  if [ $rc != 0 ]; then
    FAILS+=("logic tests")
    echo; echo "${R}Failure details${N} (full log: tests/out/unit.log):"
    sed -n '/failing tests:/,$p' "$OUT/unit.log" | grep -vE '^\s+at (node:|async |Test\.|process\.|new Promise)' | head -60
  fi
  [ $QUICK = 1 ] && SKIP_SHOTS=1
fi

if [ "${SKIP_SHOTS:-0}" = 0 ]; then
  step "Screenshots"
  if ! command -v firefox >/dev/null || ! command -v python3 >/dev/null; then
    echo "${Y}skipped${N}: needs firefox and python3"
  else
    # build the scenario page from the real index.html so it never drifts
    sed -e 's#href="style.css"#href="../../style.css"#' -e 's#src="js/#src="../../js/#g' \
        -e 's#</body>#<script src="../visual/scenarios.js"></script></body>#' index.html >"$OUT/shot.html"
    SCEN="intro worldgen worldgen2 help fly combat belt planet cylinder gate transit greatgate nograv rogue overview market market@420x860 cantina jobs yard outfit services alien tether map map@900x700 galaxy zoom primitive console codex news land derelict death menu"
    [ -n "$ONLY" ] && SCEN=$(echo "$ONLY" | tr , ' ')
    PROFILE=$(mktemp -d); trap 'rm -rf "$PROFILE"' EXIT
    rows=""
    for sc in $SCEN; do
      size=1400x850; [[ $sc == *@* ]] && size=${sc#*@}
      file="$OUT/${sc/@/_}.png"; rm -f "$file"
      timeout 90 firefox --headless --no-remote --profile "$PROFILE" --window-size="${size/x/,}" \
        --screenshot "$file" "file://$OUT/shot.html#$sc" >/dev/null 2>&1
      res=$(python3 tests/visual/check_png.py "$file"); st=$?
      if [ $st = 0 ]; then printf '%s✔%s %-18s %s\n' "$G" "$N" "$sc" "${res#PASS }"; cls=ok
      else printf '%s✖%s %-18s %s\n' "$R" "$N" "$sc" "${res#FAIL }"; FAILS+=("screenshot $sc"); cls=bad; fi
      rows+="<figure class=$cls><img src=\"${sc/@/_}.png\" loading=lazy><figcaption><b>$sc</b> ${res}</figcaption></figure>"
    done
    cat >"$OUT/index.html" <<EOF
<!DOCTYPE html><meta charset=utf-8><title>Lightlag screenshots</title>
<style>body{background:#0b0d18;color:#dde;font:15px system-ui;margin:20px}figure{display:inline-block;margin:8px;width:460px;vertical-align:top}
img{width:100%;border:3px solid #2a3;border-radius:6px}.bad img{border-color:#e33}.bad figcaption{color:#f88}figcaption{font-size:13px}</style>
<h1>Lightlag screenshots</h1><p>$(date). Green border = passed the automatic check. Red = failed. Click an image to open it full size.</p>
$(echo "$rows" | sed 's#<img src="\([^"]*\)"#<a href="\1"><img src="\1"#g; s#</figcaption>#</figcaption></a>#g')
EOF
    echo "Contact sheet: file://$OUT/index.html"
  fi
fi

step "Result"
if [ ${#FAILS[@]} = 0 ]; then echo "${G}${B}ALL PASSED${N}"; exit 0; fi
echo "${R}${B}${#FAILS[@]} FAILED:${N}"; printf '  - %s\n' "${FAILS[@]}"; exit 1
