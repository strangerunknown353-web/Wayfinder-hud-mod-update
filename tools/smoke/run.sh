#!/usr/bin/env bash
# Runs the behavior pack's scripts in Node against a mocked @minecraft/server
# and @minecraft/server-ui. Not a substitute for in-game testing - it checks
# that every module loads, commands register, and the HUD composes.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp -r "$here/../../WayfinderHUD_BP/scripts" "$work/scripts"
cp -r "$here/mocks" "$work/node_modules"
cp "$here"/*.mjs "$work/"
cd "$work"
node test.mjs
node walk.mjs
node step2.mjs
node step3.mjs
node step4.mjs
node step5.mjs
