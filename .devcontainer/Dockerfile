# Lightlag test/dev image: node for syntax + logic tests, headless Firefox +
# python3 for screenshot checks. No npm packages are needed.
FROM debian:trixie-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      nodejs python3 firefox-esr git ca-certificates \
      fonts-dejavu-core fonts-liberation2 fonts-noto-color-emoji \
 && rm -rf /var/lib/apt/lists/* \
 && ln -s /usr/bin/firefox-esr /usr/local/bin/firefox 2>/dev/null || true
ENV HOME=/tmp MOZ_HEADLESS=1 LANG=C.UTF-8
WORKDIR /work
