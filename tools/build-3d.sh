#!/bin/sh
# Construit scene.min.js = three.js r128 réduit aux classes utiles + scene.js, minifié.
# Prérequis : npm i three@0.128.0 esbuild@0.24.0 (dans ce dossier ou un parent)
set -e
cd "$(dirname "$0")/.."
npx esbuild tools/three-entry.js --bundle --minify --format=iife --legal-comments=none --outfile=/tmp/three-lite.js
npx esbuild scene.js --minify --outfile=/tmp/scene-only.js
{ printf '/* three.js r128 (MIT, voir tools/three-LICENSE) + scene.js */\n'; cat /tmp/three-lite.js /tmp/scene-only.js; } > scene.min.js
ls -l scene.min.js
