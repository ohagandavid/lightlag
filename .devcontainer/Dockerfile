# Lightlag test/dev image: Debian 13 with its own Node (the same major a Debian host runs),
# the test libraries pinned in package-lock.json (Cucumber, jsdom, Playwright) and
# Playwright's builds of Firefox and Chromium (its headless shell, the smaller one) for the screen tests.
# Build context is the repo root (see .dockerignore): docker-test.sh and devcontainer.json.

# npm runs in a throwaway stage, so the image itself carries none of Debian's npm packages.
FROM node:22-trixie-slim AS deps
WORKDIR /opt/lightlag
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM debian:trixie-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      nodejs git ca-certificates \
      fonts-dejavu-core fonts-liberation2 fonts-noto-color-emoji \
 && rm -rf /var/lib/apt/lists/*
# The packages live outside /work, so the mounted worktree needs no node_modules of its own.
ENV HOME=/tmp LANG=C.UTF-8 PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    NODE_PATH=/opt/lightlag/node_modules PATH=/opt/lightlag/node_modules/.bin:$PATH
COPY --from=deps /opt/lightlag /opt/lightlag
RUN playwright install --with-deps --only-shell firefox chromium \
 && rm -rf /var/lib/apt/lists/* /tmp/* /tmp/.[!.]*
WORKDIR /work
