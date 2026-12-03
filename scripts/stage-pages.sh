#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
dest="${1:?Pass a new staging directory}"
if [[ -e "$dest" ]]; then
  echo "Refusing to stage into an existing path: $dest" >&2
  exit 1
fi
mkdir -p "$dest/fixtures"
for name in index.html style.css engine.mjs presentation.mjs; do
  cp "$root/pages/$name" "$dest/$name"
done
cp "$root/pages/fixtures/interfaces.json" "$dest/fixtures/interfaces.json"
touch "$dest/.nojekyll"
