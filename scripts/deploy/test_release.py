import json
import unittest
from unittest.mock import patch

from release import REPO, fetch, package_digest

SHA = "a" * 40
HASH = "e" * 64
RUN = dict(id=45, head_branch="main", event="push", head_sha=SHA, status="completed",
           head_repository={"full_name": REPO}, conclusion="success")
JOB = dict(head_sha=SHA, conclusion="success")
JOBS = [dict(JOB, name="Tests und Plugin"),
        dict(JOB, name="Serverpaket", steps=[dict(name="SHA256 " + HASH, conclusion="success")])]


class ReleaseTest(unittest.TestCase):
    def test_only_latest_main_push(self):
        self.assertEqual(package_digest(RUN, JOBS, SHA), HASH)
        for change in (dict(head_branch="dev"), dict(event="pull_request"), dict(event="workflow_dispatch"),
                       dict(head_sha="b" * 40), dict(head_repository={"full_name": "other/repo"}),
                       dict(status="in_progress"), dict(conclusion="cancelled")):
            self.assertIsNone(package_digest(RUN | change, JOBS, SHA))

    def test_both_server_jobs_must_pass(self):
        for i in range(len(JOBS)):
            jobs = JOBS.copy()
            jobs[i] = jobs[i] | {"conclusion": "failure"}
            self.assertIsNone(package_digest(RUN, jobs, SHA))
        self.assertEqual(package_digest(RUN | {"conclusion": "failure"}, JOBS, SHA), HASH)
        with self.assertRaises(ValueError):
            package_digest(RUN, [JOBS[0], JOBS[1] | {"steps": []}], SHA)

    @patch("release.get")
    def test_reject_replaced_asset(self, get):
        get.side_effect = [json.dumps({"workflow_runs": [RUN]}), json.dumps({"jobs": JOBS}), b"changed"]
        with self.assertRaisesRegex(ValueError, "does not match"):
            fetch(SHA)
