"""Run with python3 -m unittest discover -s scripts/deploy."""

import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path

from plugin import DEPS, ENDPOINTS, MODULE, SDK, prepare


SHA = "a" * 40
TARGET = ".NETCoreApp,Version=v10.0"
INDEX = "kingbee/index.html"


def deps(module, sdk):
    entries = {
        "MatGame/0.1.22": {"dependencies": {MODULE: module}},
        MODULE + "/" + module: {"dependencies": {SDK: sdk},
                                "runtime": {MODULE + ".dll": {"assemblyVersion": "0.5.0.0"}}},
        SDK + "/" + sdk: {"runtime": {SDK + ".dll": {"assemblyVersion": "0.1.0.0"}}},
    }
    return {"runtimeTarget": {"name": TARGET}, "targets": {TARGET: entries},
            "libraries": {k: {"type": "project"} for k in entries}}


def endpoint(path):
    return {"Route": path, "AssetFile": path, "Selectors": [], "EndpointProperties": []}


def manifest(*entries):
    return {"Version": 1, "ManifestType": "Publish", "Endpoints": list(entries)}


class PluginTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.archive = Path(tmp.name) / "plugin.tar.gz"
        self.out = Path(tmp.name) / "candidate"
        self.files = {
            "VERSION": b"0.5.108-20261217\n", "REVISION": SHA.encode(),
            "KingBee.Module.dll": b"assembly", "KingBee.Module.pdb": b"symbols",
            INDEX: b"index", INDEX + ".br": b"compressed",
        }
        compressed = endpoint(INDEX + ".br")
        self.assets = manifest(endpoint(INDEX), compressed, {
            **compressed, "Route": INDEX, "Selectors": [{"Name": "Content-Encoding", "Value": "br"}]
        })
        self.package = deps("0.5.108", "0.1.108")
        self.live = deps("0.5.84", "0.1.22")
        self.live["targets"][TARGET]["Other/1.0"] = {"runtime": {"Other.dll": {}}}
        self.live["libraries"]["Other/1.0"] = {"type": "project"}
        self.other = endpoint("other/index.html")
        self.current = manifest(endpoint("kingbee/old.js"), self.other)

    def build(self, extra=None):
        with tarfile.open(self.archive, "w:gz") as tar:
            files = {**self.files, DEPS: json.dumps(self.package).encode(),
                     ENDPOINTS: json.dumps(self.assets).encode()}
            for name, data in files.items():
                entry = tarfile.TarInfo("./" + name)
                entry.size = len(data)
                tar.addfile(entry, io.BytesIO(data))
            if extra:
                tar.addfile(extra, io.BytesIO(b"x"))
        return prepare(self.archive, self.out, SHA, self.live, self.current)

    def test_merge_preserves_all_other_games_and_live_sdk(self):
        self.assertEqual(self.build(), "0.5.108-20261217")
        merged = json.loads((self.out / DEPS).read_bytes())
        expected = deps("0.5.108", "0.1.22")
        expected["targets"][TARGET]["Other/1.0"] = {"runtime": {"Other.dll": {}}}
        expected["libraries"]["Other/1.0"] = {"type": "project"}
        self.assertEqual(merged, expected)
        routes = json.loads((self.out / ENDPOINTS).read_bytes())
        self.assertEqual(routes["Endpoints"], [self.other] + self.assets["Endpoints"])
        for name, data in self.files.items():
            self.assertEqual((self.out / name).read_bytes(), data)

    def test_reject_unsafe_unlisted_and_duplicate_paths(self):
        for name in ("../outside", "/absolute", "kingbee/../x", "kingbee\\x", INDEX,
                     "other/index.html", "kingbee/unlisted.js", "Dockerfile", "MatGame.Sdk.dll"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                extra = tarfile.TarInfo(name)
                extra.size = 1
                self.build(extra)
        self.assertFalse(self.out.exists())

    def test_reject_links(self):
        for kind in (tarfile.SYMTYPE, tarfile.LNKTYPE):
            with self.subTest(kind=kind), self.assertRaises(ValueError):
                entry = tarfile.TarInfo("kingbee/link")
                entry.type, entry.linkname = kind, "../x"
                self.build(entry)

    def test_reject_wrong_revision(self):
        self.files["REVISION"] = b"b" * 40
        with self.assertRaises(ValueError):
            self.build()

    def test_reject_extra_dependency(self):
        self.package["targets"][TARGET][MODULE + "/0.5.108"]["dependencies"]["Other"] = "1.0"
        with self.assertRaises(ValueError):
            self.build()

    def test_reject_incompatible_sdk(self):
        self.package["targets"][TARGET][SDK + "/0.1.108"]["runtime"][SDK + ".dll"]["assemblyVersion"] = "0.2.0.0"
        with self.assertRaises(ValueError):
            self.build()

    def test_reject_conflicting_json_keys(self):
        self.assets["Endpoints"][0]["route"] = "other/index.html"
        with self.assertRaisesRegex(ValueError, "Duplicate manifest key"):
            self.build()

    def test_reject_cross_game_or_duplicate_routes(self):
        for entry in (endpoint(INDEX), {**endpoint(INDEX), "Route": "other/index.html"},
                      {**endpoint(INDEX), "AssetFile": "other/index.html"}):
            with self.subTest(entry=entry), self.assertRaises(ValueError):
                self.assets["Endpoints"].append(entry)
                try:
                    self.build()
                finally:
                    self.assets["Endpoints"].pop()
