"""Read-only checks for a staged, live or public MatGame web service."""
import json
import re
import sys
import urllib.request
from pathlib import Path


def check(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def verify(url, phase):
    def get(path):
        with urllib.request.urlopen(url + path, timeout=12) as res:
            check(res.status == 200, path)
            return res.read()

    prior = json.loads(Path("discovery.before.json").read_bytes())
    current = json.loads(get("/.well-known/matgame"))
    games = {g["id"]: g for g in current["games"]}
    old = {g["id"]: g for g in prior["games"]}
    check(current["version"] == prior["version"], "Host version changed")
    check(games.keys() == old.keys() and len(games) == len(current["games"]), "Changed game list")
    check(games["kingbee"]["status"] == "ok", "KingBee unavailable")
    for key in old.keys() - {"kingbee"}:
        check(games[key] == old[key], f"{key} changed")
    check(get("/"), "Empty portal")
    for key, game in games.items():
        if game["status"] == "ok":
            check(re.fullmatch("[a-z0-9-]+", key) and get(f"/{key}/"), f"{key} unavailable")

    version = Path("candidate/VERSION").read_text().strip()
    info = json.loads(get("/kingbee/api/info"))
    check(info["version"] == version and info["game"] == "kingbee", "Unexpected KingBee version")
    index = get("/kingbee/")
    root = Path("candidate/kingbee")
    for js in re.findall(rb'src="(/kingbee/assets/[^"]+\.js)"', (root / "index.html").read_bytes()):
        check(js in index, "Index references a different bundle")
    for file in root.rglob("*"):
        if file.is_file() and file.name != "index.html" and file.suffix not in (".br", ".gz"):
            route = "/kingbee/" + file.relative_to(root).as_posix()
            check(get(route) == file.read_bytes(), "Asset mismatch: " + route)
    Path(f"discovery.{phase}.json").write_text(json.dumps(current))
    print(f"{phase}: KingBee {version}, {len(games)} games, host {current['version']}")


if __name__ == "__main__":
    verify(*sys.argv[1:])
