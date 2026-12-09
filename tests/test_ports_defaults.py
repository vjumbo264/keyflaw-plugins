"""Locks the owner-specified defaults of the ported effects."""
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def params(pack_path, effect):
    p = ROOT / pack_path / "source" / "effects" / effect / "effect.json"
    return {q["id"]: q for q in json.loads(p.read_text())["params"]}


class RippleDefaults(unittest.TestCase):
    P = params("packs/distortion-and-glitch/motionsalt-distortion", "ms_bcc_ripple")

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

    def test_light_colour_is_three_scalars_not_vec3(self):
        """Phone feedback: the vec3 COLOR picker came up empty. kfplug uses a `colors` entry over scalars."""
        for ch in "RGB":
            self.assertEqual(self.P["lightColor" + ch]["type"], "scalar")
            self.assertEqual(self.P["lightColor" + ch]["default"], 1)




class InfernoDefaults(unittest.TestCase):
    ROOT = ROOT / 'packs/generators/motionsalt-generators'
    EFFECT = json.loads((ROOT / 'source/effects/ms_infernofx/effect.json').read_text())

    def test_harness_controls_and_preset_choices(self):
        ps = {p['id']: p for p in self.EFFECT['params']}
        for key, expected in dict(flameHeight=(20,100,55), turbulence=(0.4,2.6,1.45),
                                  wind=(0,2.5,1.2), distortion=(0,100,45), coreVisibility=(15,100,85),
                                  embers=(0,100,45), quality=(1,5,3)).items():
            self.assertEqual(tuple(ps[key][k] for k in ('min','max','default')), expected, key)
        self.assertEqual(ps['preset']['options'], ['Custom','Cinematic Fire','Wild Raging','Blue Plasma','Hellfire Green'])
        self.assertEqual(ps['palette']['options'], ['Natural Fire','Blue Plasma','Emerald Hellfire'])

    def test_inactive_path_and_bounded_pass_sizes(self):
        self.assertEqual(self.EFFECT['params'][0]['default'], 0)
        self.assertEqual(self.EFFECT['newInstanceValues']['amount'], 1)
        passes = self.EFFECT['passes']
        self.assertEqual([p['scale'] for p in passes], [0.5, 0.25, 0.25, 1])
        self.assertTrue(all(p['requiredParam'] == 'amount' for p in passes[:3]))
        self.assertEqual(passes[-1]['prevPass'], 0)


if __name__ == "__main__":
    unittest.main()
