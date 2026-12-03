#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
dest="${1:?Pass a new staging directory}"
if [[ -e "$dest" ]]; then
  echo "Refusing to stage into an existing path: $dest" >&2
  exit 1
fi
mkdir -p "$dest/fixtures" "$dest/reference"
for name in index.html style.css engine.mjs presentation.mjs; do
  cp "$root/pages/$name" "$dest/$name"
done
cp "$root/pages/fixtures/interfaces.json" "$dest/fixtures/interfaces.json"
cp "$root/pages/fixtures/grounding.json" "$dest/fixtures/grounding.json"
node - "$root/pages" "$dest" <<'JS'
const fs = require('node:fs'), path = require('node:path');
const [source, dest] = process.argv.slice(2);
const { records } = JSON.parse(fs.readFileSync(path.join(source,'fixtures/grounding.json')));
for (const {image} of Object.values(records)) {
  if (!/^[a-z0-9-]+\.(webp|svg)$/.test(image)) throw Error('Invalid reference filename');
  fs.copyFileSync(path.join(source,'reference',image),path.join(dest,'reference',image));
}
JS
touch "$dest/.nojekyll"
