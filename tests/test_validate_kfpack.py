import unittest

from tests.helpers import PackCase, packer


class KfpackValidation(PackCase):
    fmt = "kfpack"

    def eff(self):
        return f"effects/{self.effect_dir().name}/effect.json"

    def expect(self, rule, level="ERROR"):
        rules, d = self.rules(level)
        self.assertIn(rule, rules, d.render())

    def test_scaffold_is_clean(self):
        _, d = self.check()
        self.assertEqual(d.errors, [], d.render())

    def test_default_outside_range(self):
        self.jedit(self.eff(), lambda d: d["parameters"][0].update(default=9))
        self.expect("param-range")

    def test_missing_uniform_for_param(self):
        f = self.effect_dir() / "shader.glsl"
        f.write_text(f.read_text().replace("uniform float uWarmth;", ""))
        rules, d = self.rules()
        self.assertTrue("param-unused" in rules, d.render())

    def test_kfplug_params_field(self):
        self.jedit(self.eff(), lambda d: d.update(params=[]))
        self.expect("kfplug-field")

    def test_suite_lists_missing_effect(self):
        self.jedit("suite.json", lambda d: d["effects"].append("Ghost"))
        self.expect("effect-folder")

    def test_color_default_must_be_hex(self):
        self.jedit(self.eff(), lambda d: d["parameters"].append(
            {"key": "tint", "label": "Tint", "type": "COLOR", "default": "red"}))
        self.expect("param-color")

    def test_passes_need_two_files(self):
        self.jedit(self.eff(), lambda d: d.update(passes=["a.glsl"]))
        self.expect("passes")

    def test_precision_header_required(self):
        f = self.effect_dir() / "shader.glsl"
        f.write_text(f.read_text().replace("precision mediump float;", ""))
        self.expect("shader-header")

    def test_builds(self):
        out, d = packer.build_pack(self.pack, self.tmp / "dist", self.tmp / "stage")
        self.assertIsNotNone(out, d.render())
        self.assertTrue(out.name.endswith(".kfpack"))


if __name__ == "__main__":
    unittest.main()
