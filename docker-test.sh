#!/usr/bin/env bash
# Run ./run-tests.sh inside the Lightlag test container (.devcontainer/Dockerfile: Debian's own
# Node, the npm packages pinned in package-lock.json, and Playwright's Firefox).
# Takes the same options:  ./docker-test.sh --quick | --soak | --shots | --only market,map | --story <text> | --accept market
#                          | --coverage | --no-coverage | --plan
# Or runs any other command in the container:  ./docker-test.sh node docs/make-design-doc.js
# Each git worktree mounts only itself, so several worktrees can test at once, plus the screens'
# approved baselines, which all worktrees share: ../lightlag-baselines (or BASELINES=<dir>).
# UNIT_TESTS=tests/unit/galaxy.test.js runs just that file of unit tests (with --quick), and
# RULES_EDIT='[{"file":...,"from":...,"to":...}]' changes a rule's number for the run, in the container too.
# Results land in this worktree's tests/out/, owned by you.
set -eu
cd "$(dirname "$0")"
IMAGE=lightlag-test:$(cat .devcontainer/Dockerfile package.json package-lock.json | sha1sum | cut -c1-12)
if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  echo "Building $IMAGE (first run only, a few minutes)..." >&2
  docker build -q -t "$IMAGE" -t lightlag-test:latest -f .devcontainer/Dockerfile . >&2
fi
BASE=${BASELINES:-$PWD/../lightlag-baselines}; mkdir -p "$BASE"; BASE=$(cd "$BASE" && pwd)
# the screens in both browsers; SCREEN_BROWSER=firefox (or chromium) for just one
export SCREEN_BROWSER=${SCREEN_BROWSER:-firefox chromium}
TTY=; [ -t 1 ] && TTY=-t
# a node_modules folder from a local npm install must not shadow the image's packages
MASK=; [ -d node_modules ] && MASK="--mount type=tmpfs,destination=/work/node_modules"
CMD=(./run-tests.sh "$@"); [ $# -gt 0 ] && [[ $1 != -* ]] && CMD=("$@")
set -o pipefail
docker run --rm --init $TTY --shm-size=1g --network=none $MASK \
  --user "$(id -u):$(id -g)" -e TEST_SEED -e SOAK_JUMPS -e SCREEN_BROWSER -e UNIT_TESTS -e RULES_EDIT -e BASELINES=/baselines \
  -v "$PWD:/work" -v "$BASE:/baselines" -w /work "$IMAGE" "${CMD[@]}" \
  | sed -u "s#file:///work/#file://$PWD/#"
