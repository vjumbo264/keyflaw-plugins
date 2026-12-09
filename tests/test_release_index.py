"""release-check rules and README index status logic (no GL needed)."""
import json
from unittest.mock import patch
import re

from tests.helpers import PackCase  # noqa: E402  (importing helpers puts tools/ on sys.path)
from kflib import index as kfindex, release  # noqa: E402


class ReleaseCase(PackCase):
    def good_report(self, **over):
        r = {"result": "passed", "version": "0.1.0", "source_hash": self.pack.source_hash(), "references_missing": []}
        r.update(over)
        return r

    def rules(self, report, **kw):
        model, d = self.check()
        self.assertEqual(len(d.errors), 0, d.render())
        out = release.release_check(self.pack, model, report, check_remote=False, **kw)
        return {i[1] for i in out.errors}

    def test_clean_release_passes(self):
        self.assertEqual(self.rules(self.good_report()), set())

    def test_missing_report(self):
        self.assertIn("release-sim", self.rules(None))

    def test_failed_report(self):
        self.assertIn("release-sim", self.rules(self.good_report(result="failed")))

    def test_stale_report_after_source_change(self):
        rep = self.good_report()
        (self.effect_dir() / "pass0.frag").write_text((self.effect_dir() / "pass0.frag").read_text() + "\n// changed\n")
        self.assertIn("release-sim", self.rules(rep))

    def test_version_mismatch_is_stale(self):
        self.assertIn("release-sim", self.rules(self.good_report(version="9.9.9")))

    def test_missing_references_block_release(self):
        self.assertIn("release-references", self.rules(self.good_report(references_missing=["a_landscape.png"])))

    def test_changelog_section_required(self):
        (self.dir / "CHANGELOG.md").write_text("# Changelog\n\n## 0.0.9\n- old\n")
        self.assertIn("release-changelog", self.rules(self.good_report()))

    def test_bad_version_format(self):
        self.jedit("manifest.json", lambda d: d.update(version="1.0"))
        model, d = self.check()
        out = release.release_check(self.pack, model, self.good_report(version="1.0"), check_remote=False)
        self.assertIn("release-version", {i[1] for i in out.errors})

    def test_existing_tag_refuses_release(self):
        orig = release.pack_tags
        release.pack_tags = lambda pack: [("0.1.0", "demo-pack-v0.1.0")]
        try:
            self.assertIn("release-exists", self.rules(self.good_report()))
        finally:
            release.pack_tags = orig

    def test_tag_and_asset_names(self):
        self.assertEqual(release.tag_for(self.pack, "1.2.3"), "demo-pack-v1.2.3")
        model, _ = self.check()
        self.assertTrue(packer_asset(self.pack, model).endswith("-0.1.0.kfplug"))

    def test_release_notes_mention_asset_and_status(self):
        model, _ = self.check()
        notes = release.release_notes(self.pack, model, None, "x-0.1.0.kfplug", "o/r")
        self.assertIn("x-0.1.0.kfplug", notes)
        self.assertIn("Not yet confirmed on a phone", notes)


def packer_asset(pack, model):
    from kflib import packer
    return packer.asset_name(pack, model)


class IndexCase(PackCase):
    def md(self, tags=None):
        """Only the pack's table row (the static header text also contains the status words)."""
        full = kfindex.build_index([self.pack], tags_fn=lambda p: tags or [])
        return "\n".join(l for l in full.splitlines() if l.startswith("| [Demo"))

    def write_report(self, **over):
        rep = {"result": "passed", "version": "0.1.0", "source_hash": self.pack.source_hash()}
        rep.update(over)
        (self.dir / "screenshots").mkdir(exist_ok=True)
        (self.dir / "screenshots" / "report.json").write_text(json.dumps(rep))

    def test_needs_simulation_without_report(self):
        self.assertIn("needs simulation", self.md())

    def test_passed_simulation(self):
        self.write_report()
        self.assertIn("passed simulation", self.md())

    def test_failed_simulation(self):
        self.write_report(result="failed")
        self.assertIn("simulation failed", self.md())

    def test_stale_report_not_reported_as_passed(self):
        self.write_report(source_hash="0000")
        self.assertIn("needs simulation (source changed)", self.md())
        self.assertNotIn("passed simulation", self.md())

    def test_confirmed_on_phone_only_for_matching_version(self):
        self.write_report()
        (self.dir / "STATUS.json").write_text(json.dumps({"confirmed_on_phone": {"version": "0.1.0", "date": "2026-12-05"}}))
        self.assertIn("confirmed on phone", self.md())
        (self.dir / "STATUS.json").write_text(json.dumps({"confirmed_on_phone": {"version": "0.0.9", "date": "2026-12-05"}}))
        self.assertNotIn("confirmed on phone", self.md())
        self.assertIn("passed simulation", self.md())

    def test_download_links_per_version(self):
        md = self.md([("0.1.0", "demo-pack-v0.1.0"), ("0.2.0", "demo-pack-v0.2.0")])
        self.assertRegex(md, r"releases/download/demo-pack-v0\.2\.0/motionsalt\.demo-pack-0\.2\.0\.kfplug")
        self.assertIn("demo-pack-v0.1.0/motionsalt.demo-pack-0.1.0.kfplug", md)
        self.assertIn("unreleased", md)  # source is 0.1.0 but latest tag is 0.2.0 -> flagged

    def test_download_link_uses_historical_asset_format(self):
        with patch.object(release, "git", side_effect=["", "packs/color-and-light/demo-pack/source/suite.json\n",
                                                      '{"id":"com.motionsalt.suite","version":"0.1.0"}']):
            self.assertIn("demo-pack-v0.1.0/com.motionsalt.suite-0.1.0.kfpack",
                          self.md([("0.1.0", "demo-pack-v0.1.0")]))

    def test_not_released_yet(self):
        self.assertIn("not released yet", self.md())

    def test_empty_index_has_hint(self):
        self.assertIn("kf.py new", kfindex.build_index([], tags_fn=lambda p: []))

    def test_every_row_has_six_cells(self):
        rows = [l for l in self.md().splitlines() if l.startswith("| [")]
        self.assertTrue(rows)
        for r in rows:
            self.assertEqual(len(re.findall(r"(?<!\\)\|", r)), 7, r)
