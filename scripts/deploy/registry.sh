#!/usr/bin/env bash
# Use MatDock's private read-only registry and its local writer only under the shared switch lock.
set -euo pipefail
source "$(dirname "$0")/site.conf"
new=$1
tag=$2
seed="$writer/matgame-production:$tag"
[[ $(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "http://$registry/v2/matgame-production/manifests/$tag") == 404 ]]
if ss -ltn | grep -Fq ":${writer##*:} "; then echo 'Registry writer already active'; exit 1; fi
cid=$(docker run -d --network host --user "$(id -u):$(id -g)" \
  -v "$releases/seed/seed-registry.yml:/etc/distribution/config.yml:ro" \
  -v "$releases/registry/data:/var/lib/registry" "$registry_image")
trap 'docker rm -f "$cid" >/dev/null' EXIT
for i in {1..30}; do
  if curl -fsS --max-time 2 "http://$writer/v2/" >/dev/null 2>&1; then break; fi
  sleep 1
done
[[ $(docker inspect -f '{{.State.Running}}' "$cid") == true ]]
docker tag "$new" "$seed"
docker push "$seed" >registry.log
docker image rm "$seed" >/dev/null
docker rm -f "$cid" >/dev/null
trap - EXIT
docker pull "$new" >>registry.log
[[ $(docker image inspect -f '{{.Id}}' "$new") == "$(cat release-image.id)" ]]
date -u +%FT%TZ >registry.ok
