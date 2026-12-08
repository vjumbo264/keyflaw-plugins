import json
from unittest import mock

from tests.helpers import PackCase, ROOT
from kflib import common, index, release, scaffold
from kflib.categories import load_categories


class CategoryCase(PackCase):
    def test_single_source_of_truth_and_utilities(self):
        self.assertEqual(len(load_categories()), 11)
        self.assertIsNone(load_categories()['utilities']['keyflaw'])
        with self.assertRaisesRegex(SystemExit, 'non-importable'):
            scaffold.scaffold('helper', category='utilities')

    def test_scaffold_maps_both_formats(self):
        for kind in ('kfpack', 'kfplug'):
            with self.subTest(kind=kind):
                d = scaffold.scaffold(kind, kind, category='motion-and-transform')
                fx = next((d / 'source/effects').glob('*/effect.json'))
                self.assertEqual(json.loads(fx.read_text())['category'], 'Gerak')
                if kind == 'kfpack':
                    self.assertEqual(json.loads((d / 'source/suite.json').read_text())['category'], 'Gerak')
                self.assertEqual(json.loads((d / 'pack.json').read_text())['category'], 'motion-and-transform')

    def test_discovery_and_globally_unique_slugs(self):
        with mock.patch.object(common, 'PACKS_DIR', self.tmp):
            self.assertEqual(common.discover_packs()[0].dir, self.dir)
            self.assertEqual(common.discover_packs(['demo-pack', str(self.dir)])[1].dir, self.dir)
            with self.assertRaisesRegex(SystemExit, 'Unknown pack'):
                common.discover_packs(['typo'])
            dupe = self.tmp / 'motion-and-transform' / self.dir.name / 'source'
            dupe.mkdir(parents=True)
            with self.assertRaisesRegex(SystemExit, 'Duplicate pack slug'):
                common.discover_packs()

    def test_category_index_and_metadata_stay_in_sync(self):
        with mock.patch.object(common, 'PACKS_DIR', self.tmp), mock.patch.object(index, 'PACKS_DIR', self.tmp):
            path = self.tmp / 'readme.md'
            index.write_index(path)
            local = (self.dir.parent / 'README.md').read_text()
            self.assertIn('(./demo-pack/)', local)
            self.assertIn('needs simulation', local)
            self.assertTrue(all(p.read_text() == text for p, text in index.index_files(path)))

    def test_versioncode_survives_a_category_move(self):
        starter = common.Pack(ROOT / 'packs/color-and-light/example-starter')
        tag = 'example-starter-v1.0.1'
        if release.git('rev-parse', '--verify', tag):
            self.assertEqual(json.loads(release.historical_manifest(starter, tag))['versionCode'], 2)
        else:
            self.skipTest('historical git tag not available')

    def test_versioncode_checks_legacy_and_categorized_tag_paths(self):
        for path in ('packs/demo-pack/source/manifest.json', 'packs/stylize/demo-pack/source/manifest.json'):
            with self.subTest(path=path), mock.patch.object(release, 'git', side_effect=[path, '{"versionCode": 7}']) as git:
                self.assertEqual(json.loads(release.historical_manifest(self.pack, 'v-old'))['versionCode'], 7)
                git.assert_called_with('show', f'v-old:{path}')
