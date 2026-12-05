import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from kflib import scaffold as sc  # noqa: E402
from kflib.common import Diags, Pack  # noqa: E402
from kflib import packer  # noqa: E402


class PackCase(unittest.TestCase):
    """Creates a fresh scaffolded pack in a temp packs dir for every test."""
    fmt = "kfplug"

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self._old = sc.PACKS_DIR
        sc.PACKS_DIR = self.tmp
        self.dir = sc.scaffold("demo-pack", self.fmt)
        self.pack = Pack(self.dir)

    def tearDown(self):
        sc.PACKS_DIR = self._old
        shutil.rmtree(self.tmp, ignore_errors=True)

    def effect_dir(self):
        return next((self.dir / "source" / "effects").iterdir())

    def jedit(self, rel, fn):
        p = self.dir / "source" / rel
        d = json.loads(p.read_text())
        fn(d)
        p.write_text(json.dumps(d, indent=2))

    def check(self, lint=True):
        return packer.check_pack(self.pack, self.tmp / "stage", do_lint=lint)

    def rules(self, level="ERROR"):
        _, d = self.check()
        return {i[1] for i in d.items if i[0] == level}, d
