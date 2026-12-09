"""Structural regressions for generated serial .kfpack passes."""
import subprocess
import tempfile
import unittest
from pathlib import Path

from tests import helpers  # puts tools/ on sys.path
from build_suite_variants import make, read
from kflib.common import Pack
from kflib.packer import build_pack


class SuiteVariants(unittest.TestCase):
    def test_inferno_uses_serial_passes_only(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            make(root, 'generators', 'motionsalt-generators-suite', 'com.motionsalt.generators',
                 '1.0.0', 'ms_infernofx', 'MS_infernofx')
            pack = Pack(root / 'motionsalt-generators-suite')
            dst = pack.source / 'effects/MS_infernofx'
            effect = read(dst / 'effect.json')
            self.assertEqual(len(effect['passes']), 4)
            self.assertNotIn('amount', [p['key'] for p in effect['parameters']])
            self.assertNotRegex((dst / 'pass3.glsl').read_text(), r'\bu(Input|Prev|Original|Amount)\b')
            archive, diags = build_pack(pack, root / 'dist', root / 'stage')
            self.assertFalse(diags.errors, diags.render())
            self.assertEqual(archive.name, 'com.motionsalt.generators-1.0.0.kfpack')

    def test_legacy_lowjpeg_id_kept(self):
        if subprocess.run(['git', 'rev-parse', '--verify', 'motionsalt-stylize-v1.0.0'],
                          capture_output=True).returncode:
            self.skipTest('historical release tag not fetched')
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            make(root, 'stylize', 'motionsalt-stylize-suite', 'com.motionsalt.stylize',
                 '1.1.0', 'ms_crimsonfx', 'MS_crimsonfx')
            pack = Pack(root / 'motionsalt-stylize-suite')
            self.assertEqual(read(pack.source / 'suite.json')['effects'], ['MS_lowjpeg', 'MS_crimsonfx'])
            archive, diags = build_pack(pack, root / 'dist', root / 'stage')
            self.assertFalse(diags.errors, diags.render())
            self.assertEqual(archive.name, 'com.motionsalt.stylize-1.1.0.kfpack')
