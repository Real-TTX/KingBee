"""Build the KingBee-only Docker context from a CI package and two running host manifests."""

import gzip
import io
import json
import re
import tarfile
from pathlib import Path

DEPS = "MatGame.deps.json"
ENDPOINTS = "MatGame.staticwebassets.endpoints.json"
MODULE = "KingBee.Module"
SDK = "MatGame.Sdk"
ROOT_FILES = {DEPS, ENDPOINTS, "VERSION", "REVISION", MODULE + ".dll", MODULE + ".pdb"}
ASSET = re.compile(r"kingbee(?:/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*)+")
MAX_BYTES = 64 * 1024 * 1024


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def read_package(archive):
    # Bound decompression before parsing tar headers. Never extract archive paths,
    # links, ownership or modes with tarfile.extract().
    with gzip.open(archive, "rb") as stream:
        data = stream.read(MAX_BYTES + 1)
    check(len(data) <= MAX_BYTES, "Package too large")
    files, seen = {}, set()
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as tar:
        for i, member in enumerate(tar):
            name = member.name.removeprefix("./")
            check(i < 2048 and name.lower() not in seen, "Excessive or duplicate archive entries")
            seen.add(name.lower())
            if member.isdir():
                check(name in {".", "kingbee"} or ASSET.fullmatch(name), "Unexpected directory")
                continue
            check(member.type in (tarfile.REGTYPE, tarfile.AREGTYPE) and not member.issparse()
                  and 0 < member.size <= MAX_BYTES, "Expected a non-empty regular file")
            check(name in ROOT_FILES or ASSET.fullmatch(name), "Unexpected package path")
            files[name] = tar.extractfile(member).read()
    check(ROOT_FILES <= files.keys() and "kingbee/index.html" in files, "Incomplete package")
    return files


def key_for(target, name):
    matches = [key for key in target if key.startswith(name + "/")]
    check(len(matches) == 1, "Missing or ambiguous library: " + name)
    return matches[0]


def unique_keys(pairs):
    # Prevent a second "route" field from overriding a validated "Route" in .NET.
    check(len({key.casefold() for key, _ in pairs}) == len(pairs), "Duplicate manifest key")
    return dict(pairs)


def merge_deps(live, package, version):
    """Reuse the host's SDK binding and all dependency metadata other than the plugin version."""
    target = live["runtimeTarget"]["name"]
    source = package["runtimeTarget"]["name"]
    check(target.split("/")[0] == source and set(package["targets"]) == {source}, "Runtime mismatch")
    old, new = live["targets"][target], package["targets"][source]
    old_key, new_key = key_for(old, MODULE), MODULE + "/" + version
    old_sdk, new_sdk = key_for(old, SDK), key_for(new, SDK)
    host = key_for(old, "MatGame")
    expected = {key_for(new, "MatGame"), new_key, new_sdk}
    check(set(new) == set(package["libraries"]) == expected, "Unexpected package dependencies")
    for entries, plugin, sdk in [(old, old_key, old_sdk), (new, new_key, new_sdk)]:
        check(entries[plugin]["dependencies"] == {SDK: sdk.split("/")[1]}, "Unexpected plugin dependency")
        check(set(entries[plugin]["runtime"]) == {MODULE + ".dll"}, "Unexpected plugin assembly")
    check(old[old_key]["runtime"] == new[new_key]["runtime"], "Incompatible plugin assembly")
    check(old[old_sdk]["runtime"] == new[new_sdk]["runtime"]
          and new[new_sdk]["runtime"][SDK + ".dll"]["assemblyVersion"] == "0.1.0.0",
          "Incompatible SDK assembly")
    check(old[host]["dependencies"][MODULE] == old_key.split("/")[1], "Host binding mismatch")
    # Replace just the module keys and the direct host reference. Never import
    # package target metadata (the build harness is not the production host).
    for table in (old, live["libraries"]):
        table[new_key] = table.pop(old_key)
    old[host]["dependencies"][MODULE] = version


def merge_endpoints(live, package, assets):
    check(live["Version"] == package["Version"] and
          live["ManifestType"] == package["ManifestType"] == "Publish", "Manifest mismatch")
    other = []
    for endpoint in live["Endpoints"]:
        route = endpoint["Route"].lower().startswith("kingbee/")
        asset = endpoint["AssetFile"].lower().startswith("kingbee/")
        check(route == asset, "Shared endpoint crosses the game boundary")
        if not route:
            other.append(endpoint)

    # ASP.NET publishes variants of the same route for gzip and Brotli, and
    # fingerprinted aliases that carry the original path in the label property.
    seen, direct = set(), set()
    for entry in package["Endpoints"]:
        route, asset = entry["Route"], entry["AssetFile"]
        check(ASSET.fullmatch(route) and asset in assets, "Unexpected route or asset")
        selectors = entry["Selectors"]
        encoding = ""
        if selectors:
            check(len(selectors) == 1 and selectors[0]["Name"] == "Content-Encoding",
                  "Unexpected selector")
            encoding = selectors[0]["Value"]
            check(encoding in ("gzip", "br"), "Unsupported encoding")
        identity = (route.lower(), encoding)
        check(identity not in seen, "Duplicate route")
        seen.add(identity)
        props = {p["Name"]: p["Value"] for p in entry["EndpointProperties"]}
        label = props.get("label", route)
        suffix = {"gzip": ".gz", "br": ".br", "": ""}[encoding]
        check(label + suffix == asset and label in assets, "Unexpected endpoint alias")
        if "label" in props:
            fp = props["fingerprint"]
            check(re.fullmatch(r"[a-z0-9]+", fp) and route.replace("." + fp + ".", ".", 1) == label,
                  "Unexpected fingerprint")
        elif not encoding:
            direct.add(asset)
    check(direct == assets, "Missing or unlisted static files")
    live["Endpoints"] = other + package["Endpoints"]


def prepare(archive: Path, candidate: Path, revision: str, deps: dict, endpoints: dict) -> str:
    """Validate before writing. The supplied snapshots must come from the same live image."""
    files = read_package(archive)
    version = files["VERSION"].decode("ascii").strip()
    check(re.fullmatch(r"\d+\.\d+\.\d+-\d{8}", version, re.ASCII), "Invalid release version")
    check(re.fullmatch(r"[0-9a-f]{40}", revision)
          and files["REVISION"].decode("ascii").strip() == revision, "Revision mismatch")
    published = json.loads(files[ENDPOINTS], object_pairs_hook=unique_keys)
    dependencies = json.loads(files[DEPS], object_pairs_hook=unique_keys)
    merge_endpoints(endpoints, published, files.keys() - ROOT_FILES)
    merge_deps(deps, dependencies, version.split("-")[0])
    for name, manifest in [(DEPS, deps), (ENDPOINTS, endpoints)]:
        files[name] = json.dumps(manifest, separators=(",", ":")).encode()

    candidate.mkdir()
    for name, data in files.items():
        dest = candidate / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        with dest.open("xb") as stream:
            stream.write(data)
        dest.chmod(0o644)
    for path in (candidate / "kingbee", *(candidate / "kingbee").rglob("*")):
        if path.is_dir():
            path.chmod(0o755)
    return version
