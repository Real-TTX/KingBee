#!/usr/bin/env bash
# Only undo this release while its own override is still selected.
set -euo pipefail
cd "$(dirname "$0")"
source ./site.conf
if [[ ${1:-} != --locked ]]; then
  exec 8>>"$releases/matgame-switch.lock"
  flock -w 120 8
fi
cmp docker-compose.yml.before "$stack/docker-compose.yml"
cmp matdock-override.yml.after "$stack/matdock-override.yml"
[[ $(docker inspect -f '{{.Id}}' matgame-db-1) == "$(cat database-container)" ]]
[[ $(docker image inspect -f '{{.Id}}' "$(cat previous-image)") == "$(cat base.id)" ]]
touch "$state/paused"
cp matdock-override.yml.before "$stack/matdock-override.yml.restore"
mv -f "$stack/matdock-override.yml.restore" "$stack/matdock-override.yml"
docker compose -p matgame -f "$stack/docker-compose.yml" -f "$stack/matdock-override.yml" \
  up -d --no-deps --no-build --pull never --wait --wait-timeout 150 web
[[ $(docker inspect -f '{{.Image}}' matgame-web-1) == "$(cat base.id)" ]]
curl -fsS --max-time 10 "$local_url/.well-known/matgame" >discovery.restored.json
cmp discovery.before.json discovery.restored.json
rm -f "$state/deployed"
date -u +%FT%TZ >rollback.time
echo "Previous web image restored. Automatic updates paused."
