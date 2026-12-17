#!/usr/bin/env bash
# The new server assembly runs first on an isolated network with an empty disposable database.
set -euo pipefail
bin=$(cd "$(dirname "$0")" && pwd)
name="kingbee-test-$$"
web=
db=
docker network create --internal "$name" >/dev/null
cleanup() {
  if [[ -n $web ]]; then docker rm -fv "$web" >/dev/null; fi
  if [[ -n $db ]]; then docker rm -fv "$db" >/dev/null; fi
  docker network rm "$name" >/dev/null
}
trap cleanup EXIT
pw=$(openssl rand -hex 32)
db=$(docker run -d --network "$name" --network-alias db -e POSTGRES_USER=matgame -e POSTGRES_DB=matgame \
  -e POSTGRES_PASSWORD="$pw" "$(docker inspect -f '{{.Image}}' matgame-db-1)")
for i in {1..45}; do
  docker exec "$db" pg_isready -h 127.0.0.1 -U matgame -d matgame >/dev/null && break
  sleep 1
done
web=$(docker run -d --network "$name" -e MAT_PUBLIC_URL=http://localhost:2770 \
  -e MATGAME_DB="Host=db;Database=matgame;Username=matgame;Password=$pw" "$1")
for i in {1..60}; do
  health=$(docker inspect -f '{{.State.Health.Status}} {{.State.Running}}' "$web")
  [[ $health == 'healthy true' || $health == *false ]] && break
  sleep 2
done
[[ $health == 'healthy true' ]]
docker exec "$web" sh -ec 'sha256sum /app/*.dll | grep -v "/KingBee[.]Module[.]dll$"' >stage-modules.sha
ip=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$web")
python3 "$bin/verify.py" "http://$ip:2770" stage
date -u +%FT%TZ >stage.ok
