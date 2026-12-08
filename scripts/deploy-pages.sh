#!/bin/bash
# GistMarkets — deploy static export to GitHub Pages (fallback live link).
# Primary live link is Netlify (import from GitHub, no basePath needed).
# Pages serves under /gistmarkets, so build with the base path set.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== commit source to main =="
if [ ! -d .git ]; then
  git init -b main
  git remote add origin https://github.com/Theweb3Dan/gistmarkets.git
fi
git add -A
git commit -m "GistMarkets — build $(date -u +%Y-%m-%dT%H:%M:%SZ)" || echo "(nothing new to commit)"
git push origin main

echo "== build with Pages base path =="
NEXT_PUBLIC_BASE_PATH=/gistmarkets npm run build
touch out/.nojekyll

echo "== push out/ to gh-pages branch =="
TMP=$(mktemp -d)
git clone -q https://github.com/Theweb3Dan/gistmarkets.git "$TMP/repo"
cd "$TMP/repo"
git checkout -q --orphan gh-pages 2>/dev/null || git checkout -q gh-pages
git rm -rf -q . 2>/dev/null || true
cp -r ~/workspace/gistmarkets/out/. .
git add -A
git commit -q -m "Deploy GistMarkets $(date -u +%Y-%m-%dT%H:%M:%SZ)" || echo "(no changes)"
git push -q origin gh-pages --force
cd /
rm -rf "$TMP"

echo "== enable Pages (ignore 409 if already enabled) =="
gh api repos/Theweb3Dan/gistmarkets/pages -X POST \
  -F 'source[branch]=gh-pages' -F 'source[path]=/' 2>&1 | head -5 || \
gh api repos/Theweb3Dan/gistmarkets/pages -X PUT \
  -F 'source[branch]=gh-pages' -F 'source[path]=/' 2>&1 | head -5

echo "LIVE: https://theweb3dan.github.io/gistmarkets/"
