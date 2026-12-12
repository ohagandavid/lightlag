#!/usr/bin/env bash
# Run ./run-tests.sh inside the Lightlag dev container (.devcontainer/Dockerfile).
# Takes the same options:  ./docker-test.sh --quick | --soak | --shots | --only market,map
# Each git worktree mounts only itself, so several worktrees can test at once.
# Results land in this worktree's tests/out/, owned by you.
set -eu
cd "$(dirname "$0")"
IMAGE=lightlag-test:$(sha1sum .devcontainer/Dockerfile | cut -c1-12)
if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  echo "Building $IMAGE (first run only)..." >&2
  docker build -q -t "$IMAGE" -t lightlag-test:latest .devcontainer >&2
fi
TTY=; [ -t 1 ] && TTY=-t
set -o pipefail
docker run --rm --init $TTY --shm-size=1g --network=none \
  --user "$(id -u):$(id -g)" -e TEST_SEED -e SOAK_SEEDS -e SOAK_JUMPS \
  -v "$PWD:/work" -w /work "$IMAGE" ./run-tests.sh "$@" \
  | sed -u "s#file:///work/#file://$PWD/#"
