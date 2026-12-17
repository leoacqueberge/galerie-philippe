#!/usr/bin/env bash
# Régénère vendor/wall-libs.js : les bibliothèques de gestes et de physique du mur,
# regroupées en un seul fichier (pas de CDN, pas d'étape de build pour le site).
#   @use-gesture/vanilla 10.3.1 — gestes doigt / souris / trackpad (MIT) — github.com/pmndrs/use-gesture
#   motion 15.0.3               — élan, rebond et retour aux bords (MIT)   — github.com/motiondivision/motion
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
cat > "$tmp/package.json" <<'JSON'
{ "private": true }
JSON
cat > "$tmp/entry.js" <<'JS'
export { Gesture } from '@use-gesture/vanilla';
export { inertia, spring } from 'motion';
JS
(cd "$tmp" && npm install --silent @use-gesture/vanilla@10.3.1 motion@15.0.3 esbuild@0.28.2)
{
  echo '/*! wall-libs : @use-gesture/vanilla 10.3.1 (MIT, Paul Henschel & contributors) + motion 15.0.3 (MIT, Motion Division) — regroupés par tools/build-libs.sh */'
  "$tmp/node_modules/.bin/esbuild" "$tmp/entry.js" --bundle --minify --format=iife --global-name=WallLibs --target=es2018
} > vendor/wall-libs.js
rm -rf "$tmp"
echo "vendor/wall-libs.js régénéré"
