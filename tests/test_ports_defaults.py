"""Locks the owner-specified defaults of the ported effects."""
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def params(pack_path, effect):
    p = ROOT / pack_path / "source" / "effects" / effect / "effect.json"
    return {q["key"]: q for q in json.loads(p.read_text())["parameters"]}


class RippleDefaults(unittest.TestCase):
    P = params("packs/distortion-and-glitch/motionsalt-distortion", "MS_bcc_ripple")

    def test_distortion_and_chaos_default_zero(self):
        self.assertEqual(self.P["waveDistortion"]["default"], 0.0)
        self.assertEqual(self.P["chaosBlend"]["default"], 0.0)

    def test_ranges_kept(self):
        self.assertEqual((self.P["waveDistortion"]["min"], self.P["waveDistortion"]["max"]), (0.0, 90.0))
        self.assertEqual((self.P["chaosBlend"]["min"], self.P["chaosBlend"]["max"]), (0.0, 100.0))
        self.assertEqual((self.P["speed"]["min"], self.P["speed"]["max"]), (-3.0, 3.0))

    def test_harness_defaults(self):
        want = dict(height=24, perpHeight=6, waveWidth=36, speed=1.2, radius=85, insideRadius=0,
                    falloff=1.35, chaosScale=1.0, lightLevel=65, lightFocus=28, lightAngle=-45, chroma=25)
        for k, v in want.items():
            self.assertAlmostEqual(self.P[k]["default"], v, msg=k)

    def test_preset_default_is_custom(self):
        self.assertEqual(self.P["preset"]["default"], 0.0)
        self.assertEqual(self.P["preset"]["options"][1], "Liquid Pond")


if __name__ == "__main__":
    unittest.main()
