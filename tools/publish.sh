#!/bin/sh
# Überträgt app/ als einzelnen Stand auf den Zweig gh-pages
set -e
cd "$(dirname "$0")/.."
node tools/build-sw.mjs
git add -A app && git diff --cached --quiet || { echo "Bitte Änderungen in app/ zuerst committen."; exit 1; }
tree=$(git rev-parse HEAD:app)
commit=$(git commit-tree "$tree" -m "Übetool $(sed -n "s/.*VERSION = '\([^']*\)'.*/\1/p" app/js/version.js), Quellstand $(git rev-parse --short HEAD)")
git push -f origin "$commit:refs/heads/gh-pages"
