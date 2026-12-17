"""Read the latest tested package from GitHub without putting a token on the host."""
import hashlib
import json
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

from plugin import prepare

REPO = "Real-TTX/KingBee"
GITHUB = f"https://github.com/{REPO}"
API = f"https://api.github.com/repos/{REPO}"
ARCHIVE = "kingbee-plugin.tar.gz"


def head():
    ref = subprocess.check_output(["git", "ls-remote", "--exit-code", GITHUB + ".git",
                                   "refs/heads/main"], timeout=25, text=True)
    sha, branch = ref.split()
    if branch != "refs/heads/main" or not re.fullmatch("[a-f0-9]{40}", sha):
        raise ValueError("Invalid main ref")
    return sha


def get(url, limit=4 << 20):
    with urllib.request.urlopen(url, timeout=30) as r:
        if not r.url.startswith("https://"):
            raise ValueError("Insecure redirect")
        data = r.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Response too large")
    return data


def package_digest(run, jobs, revision):
    if (run["head_sha"] != revision or run["head_branch"] != "main" or run["event"] != "push"
            or run["head_repository"]["full_name"] != REPO or run["status"] != "completed"
            or run["conclusion"] not in ("success", "failure")):
        return None
    # The independent Windows upload may fail even when both server jobs succeeded.
    passed = {j["name"]: j for j in jobs if j["head_sha"] == revision and j["conclusion"] == "success"}
    if not {"Tests und Plugin", "Serverpaket"} <= passed.keys():
        return None
    for step in passed["Serverpaket"]["steps"]:
        match = re.fullmatch(r"SHA256 ([0-9a-f]{64})", step["name"])
        if match and step["conclusion"] == "success":
            return match[1]
    raise ValueError("No verified server package digest in the push run")


def fetch(revision):
    runs = json.loads(get(API + "/actions/workflows/build.yml/runs?event=push&branch=main&per_page=1"))
    run = next(iter(runs["workflow_runs"]), None)
    if not run or run["head_sha"] != revision or run["status"] != "completed":
        return False
    jobs = json.loads(get(f"{API}/actions/runs/{run['id']}/jobs"))["jobs"]
    digest = package_digest(run, jobs, revision)
    if not digest:
        return False
    # A faster subsequent push can replace the rolling asset. Never install on a mismatch.
    data = get(f"{GITHUB}/releases/download/release-channel/{ARCHIVE}?sha={revision}", 64 << 20)
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("Server package does not match the main run")
    Path(ARCHIVE).write_bytes(data)
    Path("provenance.json").write_text(json.dumps(dict(commit=revision, sha256=digest, run=run["html_url"])))
    return True


def manifest(name):
    return json.loads(subprocess.check_output(["docker", "exec", "matgame-web-1", "cat", "/app/" + name]))


if __name__ == "__main__":
    if sys.argv[1:] == ["head"]:
        print(head())
    elif sys.argv[1] == "fetch":
        sys.exit(0 if fetch(sys.argv[2]) else 10)
    elif sys.argv[1] == "prepare":
        print(prepare(Path(ARCHIVE), Path("candidate"), sys.argv[2], manifest("MatGame.deps.json"),
                      manifest("MatGame.staticwebassets.endpoints.json")))
    else:
        sys.exit("Expected head, fetch or prepare")
