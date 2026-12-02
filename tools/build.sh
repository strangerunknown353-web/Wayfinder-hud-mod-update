#!/usr/bin/env bash
# Packages the packs into dist/: a .mcpack per pack and a combined .mcaddon.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
dist="$root/dist"
rm -rf "$dist" && mkdir -p "$dist"
cd "$root"
packs=()
for pack in WayfinderHUD_BP WayfinderHUD_RP; do
  [ -d "$pack" ] || continue
  (cd "$pack" && zip -qr "$dist/$pack.mcpack" . -x '*.DS_Store')
  packs+=("$pack")
done
zip -qr "$dist/Wayfinder_HUD_v2.mcaddon" "${packs[@]}" -x '*.DS_Store'
ls -la "$dist"
