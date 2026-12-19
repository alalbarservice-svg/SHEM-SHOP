#!/bin/bash
# Builds WP-PLUGIN/shem-shimi-commerce/assets/sentry/sentry-browser-<version>.min.js from the pinned npm package.
# Why not the official CDN bundle: @sentry/browser on npm no longer ships build/bundles, and browser.sentry-cdn.com is
# not reachable from the build environment; runtime CDN loading is not allowed. Run: npm ci && bash build.sh
set -euo pipefail
cd "$(dirname "$0")"
V=$(node -p "require('./node_modules/@sentry/browser/package.json').version")
OUT=../../WP-PLUGIN/shem-shimi-commerce/assets/sentry
F=$OUT/sentry-browser-$V.min.js
mkdir -p "$OUT"
BANNER="/*! @sentry/browser $V (MIT, Functional Software Inc. dba Sentry). Self-bundled from npm by ops/sentry-bundle (esbuild $(node -p "require('./node_modules/esbuild/package.json').version")); exports: init browserTracingIntegration captureException captureMessage flush getClient logger setTag SDK_VERSION. */"
npx esbuild entry.mjs --bundle --format=iife --global-name=Sentry --platform=browser --target=es2018 --minify \
  --define:__SENTRY_DEBUG__=false --legal-comments=none "--banner:js=$BANNER" --outfile="$F" --log-level=warning
cp node_modules/@sentry/browser/LICENSE "$OUT/LICENSE-sentry-browser.txt"
# Guards: replay / feedback / profiling code must not be in the file.
# Strings unique to @sentry/replay (rrweb, session key) and @sentry/feedback (widget id). Core envelope type names like
# "replay_event" are always present and are not a sign of the replay integration.
for s in rrweb sentryReplaySession sentry-feedback; do
  if grep -q "$s" "$F"; then echo "FAIL: '$s' found in bundle"; exit 1; fi
done
grep -q "$V" "$F" || { echo "FAIL: version string missing"; exit 1; }
# sentry-init.js is hand-written (not built here) but served by the plugin too, so it is listed as well.
( cd "$OUT" && sha256sum "$(basename "$F")" sentry-init.js LICENSE-sentry-browser.txt > SHA256SUMS )
echo "built $F ($(wc -c < "$F") bytes)"; cat "$OUT/SHA256SUMS"
