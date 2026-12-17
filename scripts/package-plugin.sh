#!/usr/bin/env bash
# From the KingBee checkout, after npm run build. Keep the host and SDK out of the package.
set -euo pipefail

if [[ $# != 2 || -z $1 || ! $2 =~ ^[0-9]+$ ]]; then
  echo 'Usage: bash scripts/package-plugin.sh OUTPUT_DIR BUILD_NUMBER' >&2
  exit 2
fi
out=$1
mkdir -p -- "$out"
if [[ -n $(ls -A -- "$out") ]]; then
  echo "Output directory must be empty: $out" >&2
  exit 1
fi
test -s server/KingBee.Module/wwwroot/index.html || { echo 'Run npm run build first.' >&2; exit 1; }

tmp=$(mktemp -d -t kingbee-plugin.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
publish="$tmp/publish"
props=(-p:Channel=release -p:BuildNumber="$2" -p:BuildDate="$(date -u +%Y%m%d)")
dotnet publish scripts/PluginPublish/MatGame.csproj -c Release "${props[@]}" \
  --artifacts-path "$tmp/work" -o "$publish"

# Reject unexpected SDK assets instead of shipping endpoints for other games.
node - "$publish" <<'JS'
const fs = require('node:fs');
const path = require('node:path');
const root = process.argv[2];
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'MatGame.staticwebassets.endpoints.json'), 'utf8'));
if (manifest.ManifestType !== 'Publish' || !manifest.Endpoints.some(e => e.Route === 'kingbee/index.html')) {
  throw new Error('Missing published KingBee index');
}
for (const { Route, AssetFile } of manifest.Endpoints) {
  if (![Route, AssetFile].every(p => p.startsWith('kingbee/') && !p.includes('..') && !p.includes('\\')) ||
      !fs.statSync(path.join(root, 'wwwroot', AssetFile)).isFile()) {
    throw new Error('Unexpected published endpoint: ' + Route);
  }
}
JS

cp "$publish"/{KingBee.Module.dll,KingBee.Module.pdb,MatGame.deps.json,MatGame.staticwebassets.endpoints.json} "$out/"
cp -R "$publish/wwwroot/kingbee" "$out/"
dotnet msbuild server/KingBee.Module/KingBee.Module.csproj "${props[@]}" \
  -getProperty:InformationalVersion | tr -d '\r' > "$out/VERSION"
git rev-parse HEAD > "$out/REVISION"
