#!/usr/bin/env bash
# Install this directory independently of the payload. No server scripts are loaded from GitHub at runtime.
set -euo pipefail
umask 077
export PATH=/usr/local/bin:/usr/bin:/bin GIT_TERMINAL_PROMPT=0 PYTHONDONTWRITEBYTECODE=1
bin=$(cd "$(dirname "$0")" && pwd)
source "$bin/site.conf"
mkdir -p "$state"
exec 9>"$state/lock"
flock -n 9 || exit 0
[[ ! -e $state/paused ]] || exit 0
sha=$(python3 "$bin/release.py" head)
verify_public() {
  python3 "$bin/verify.py" "$public_url" public
  date -u +%FT%TZ >public.ok
}
if [[ $sha == "$(cat "$state/deployed" 2>/dev/null || true)" ]]; then
  if [[ -f $state/current ]]; then
    cd "$(cat "$state/current")"
    [[ -s public.ok ]] || verify_public
  fi
  exit 0
fi
if [[ -f $state/retry ]] && read -r failed until_time <"$state/retry"; then
  [[ $sha != "$failed" || $(date +%s) -ge $until_time ]] || exit 0
fi
# Use a private, disposable directory while CI is still running.
tmp=$(mktemp -d "$state/fetch.XXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
python3 "$bin/release.py" fetch "$sha" || {
  rc=$?
  if [[ $rc == 10 ]]; then
    # Back off if this head has been waiting for a long time (failed CI, missing upload).
    if [[ $(cat "$state/waiting" 2>/dev/null || true) != "$sha" ]]; then
      echo "$sha" >"$state/waiting"
    elif (( $(date +%s) - $(stat -c %Y "$state/waiting") > 600 )); then
      echo "$sha $(( $(date +%s) + 600 ))" >"$state/retry"
    fi
    exit 0
  fi
  echo "$sha $(( $(date +%s) + 300 ))" >"$state/retry"
  exit "$rc"
}
no_sessions() {
  docker exec matgame-web-1 cat /proc/net/tcp /proc/net/tcp6 |
    awk '$2 ~ /:0AD2$/ && $4=="01" {busy=1} END{exit busy}'
}
# Avoid creating a new image and backup on every retry while the server is busy.
if ! no_sessions; then
  echo "Waiting for existing connections to close"
  echo "$sha $(( $(date +%s) + 120 ))" >"$state/retry"
  exit 0
fi
echo "$sha $(( $(date +%s) + 600 ))" >"$state/retry"
base=$(docker inspect -f '{{.Config.Image}}' matgame-web-1)
base_id=$(docker inspect -f '{{.Image}}' matgame-web-1)
[[ $base == "$registry/matgame-production:"* ]]
[[ $(docker image inspect -f '{{.Id}}' "$base") == "$base_id" ]]
[[ ${base##*:} =~ ^([0-9]+\.[0-9]+\.)([0-9]+)- ]]
tag="${BASH_REMATCH[1]}$((10#${BASH_REMATCH[2]} + 1))-$(date -u +%Y%m%d)-kingbee-${sha:0:8}-$(date -u +%H%M%S)"
new="$registry/matgame-production:$tag"
rd="$releases/$tag"
mkdir "$rd"
mv kingbee-plugin.tar.gz provenance.json "$rd/"
cd "$rd"
echo "Staging $sha on $base as $tag"
printf '%s\n' "$base" >previous-image
printf '%s\n' "$base_id" >base.id
printf '%s\n' "$new" >release-image
docker inspect -f '{{.Id}}' matgame-db-1 >database-container
for f in docker-compose.yml matdock-override.yml; do cp "$stack/$f" "$f.before"; done
curl -fsS --max-time 10 "$local_url/.well-known/matgame" >discovery.before.json
python3 "$bin/release.py" prepare "$sha"
cat >candidate/Dockerfile <<'EOF'
ARG BASE
FROM ${BASE}
COPY MatGame.deps.json MatGame.staticwebassets.endpoints.json KingBee.Module.* /app/
COPY kingbee/ /app/wwwroot/kingbee/
COPY REVISION /app/KingBee.revision
EOF
docker build --network=none --build-arg "BASE=$base" -q -t "$new" candidate >build.log
docker image inspect -f '{{.Id}}' "$new" >release-image.id
hash_modules() {
  docker exec "$1" sh -ec 'sha256sum /app/*.dll | grep -v "/KingBee[.]Module[.]dll$"'
}
hash_modules matgame-web-1 >live-modules.sha
bash "$bin/stage.sh" "$new"
cmp live-modules.sha stage-modules.sha

# Serialize with deployments of the other games. Never switch from a stale parent.
exec 8>>"$releases/matgame-switch.lock"
flock -w 120 8
check_parent() {
  [[ $(docker inspect -f '{{.Image}}' matgame-web-1) == "$base_id" ]]
  [[ $(docker inspect -f '{{.State.Health.Status}}' matgame-web-1) == healthy ]]
  [[ $(docker inspect -f '{{.Id}}' matgame-db-1) == "$(cat database-container)" ]]
  cmp "$stack/docker-compose.yml" docker-compose.yml.before
  cmp "$stack/matdock-override.yml" matdock-override.yml.before
  [[ $(readlink "$stack/docker-compose.override.yml") == matdock-override.yml ]]
  [[ ! -e $state/paused && $(python3 "$bin/release.py" head) == "$sha" ]]
}
check_parent
bash "$bin/registry.sh" "$new" "$tag"
check_parent
docker exec matgame-db-1 pg_dump -U matgame -d matgame -Fc >before.dump
docker exec -i matgame-db-1 pg_restore --list <before.dump >restore-list.txt
grep -q 'TABLE ' restore-list.txt
docker exec matgame-web-1 tar -czf - -C /data . >data-before.tar.gz
sha256sum before.dump data-before.tar.gz >backup-sha256.txt
cp "$bin/rollback.sh" "$bin/site.conf" .
python3 - <<'PY'
from pathlib import Path
src = Path("matdock-override.yml.before").read_text()
old, new = (Path(f).read_text().strip() for f in ("previous-image", "release-image"))
if src.count(old) != 1:
    raise ValueError("Unexpected MatDock override")
Path("matdock-override.yml.after").write_text(src.replace(old, new))
PY
compose=(docker compose -p matgame -f "$stack/docker-compose.yml")
"${compose[@]}" -f matdock-override.yml.after config --images | grep -Fx "$new" >/dev/null
# A quiet WebSocket can still be an active game. Wait for connections to drain.
for i in {1..15}; do
  no_sessions && break
  sleep 3
done
check_parent
curl -fsS --max-time 10 "$local_url/kingbee/api/info" | python3 -c '
import json,sys
d=json.load(sys.stdin)
sys.exit(0 if d["players"]==d["playing"]==d["rooms"]==0 else "KingBee match active")'
no_sessions || { echo "Traffic still active, deferring update"; exit 1; }
cp matdock-override.yml.after "$stack/matdock-override.yml.kingbee"
mv -f "$stack/matdock-override.yml.kingbee" "$stack/matdock-override.yml"
restore() {
  trap - ERR HUP INT TERM
  echo "Activation failed, restoring the previous web image"
  bash rollback.sh --locked
  exit 1
}
trap restore ERR HUP INT TERM
"${compose[@]}" -f "$stack/matdock-override.yml" up -d --no-deps --no-build --pull never --wait --wait-timeout 150 web
[[ $(docker inspect -f '{{.Id}}' matgame-db-1) == "$(cat database-container)" ]]
[[ $(docker inspect -f '{{.Image}}' matgame-web-1) == "$(cat release-image.id)" ]]
hash_modules matgame-web-1 >after-modules.sha
cmp live-modules.sha after-modules.sha
python3 "$bin/verify.py" "$local_url" live
trap - ERR HUP INT TERM
date -u +%FT%TZ >live.ok
echo "$rd" >"$state/current"
echo "$sha" >"$state/deployed.new"
mv "$state/deployed.new" "$state/deployed"
rm -f "$state/retry" "$state/waiting"
flock -u 8
# A public network failure must not roll back a working service or cause another restart.
verify_public
echo "Deployed $sha as $tag"
