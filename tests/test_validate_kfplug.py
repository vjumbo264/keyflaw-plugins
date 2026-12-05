import json
import unittest

from tests.helpers import PackCase, packer


class KfplugValidation(PackCase):
    def test_scaffold_is_clean(self):
        _, d = self.check()
        self.assertEqual(d.items, [], d.render())

    def mutate_effect(self, fn):
        self.jedit(f"effects/{self.effect_dir().name}/effect.json", fn)

    def expect(self, rule, level="ERROR"):
        rules, d = self.rules(level)
        self.assertIn(rule, rules, d.render())
        return d

    def test_manifest_problems(self):
        self.jedit("manifest.json", lambda d: d.update(api=2))
        self.expect("manifest-format")

    def test_bad_pack_id(self):
        self.jedit("manifest.json", lambda d: d.update(id="Bad ID"))
        self.expect("manifest-id")

    def test_versioncode_must_be_whole_number(self):
        self.jedit("manifest.json", lambda d: d.update(versionCode=0))
        self.expect("manifest-versioncode")

    def test_listed_effect_missing(self):
        self.jedit("manifest.json", lambda d: d["effects"].append("ghost"))
        d = self.expect("effect-folder")
        self.assertIn("ghost", d.render())

    def test_folder_id_mismatch(self):
        self.mutate_effect(lambda d: d.update(id="other"))
        self.expect("effect-id")

    def test_category_must_be_one_of_eight(self):
        self.mutate_effect(lambda d: d.update(category="Distortion"))
        self.expect("effect-category")

    def test_scalar_default_outside_range(self):
        self.mutate_effect(lambda d: d["params"][0].update(default=5))
        self.expect("param-range")

    def test_kfpack_field_in_kfplug(self):
        self.mutate_effect(lambda d: d.update(expandBounds=0.3))
        self.expect("kfpack-field")

    def test_color_type_not_allowed(self):
        self.mutate_effect(lambda d: d["params"][0].update(type="COLOR"))
        self.expect("param-type")

    def test_unknown_param_in_preset(self):
        self.mutate_effect(lambda d: d["presets"][0]["values"].update(nope=1))
        self.expect("preset")

    def test_pass_prevpass_forward_reference(self):
        self.mutate_effect(lambda d: d["passes"][0].update(prevPass=0))
        self.expect("pass-prevpass")

    def test_pass_scale_invalid(self):
        self.mutate_effect(lambda d: d["passes"][0].update(scale=0.3))
        self.expect("pass-scale")

    def test_pass_shader_missing(self):
        self.mutate_effect(lambda d: d["passes"][0].update(shader="nope.frag"))
        self.expect("pass-shader")

    def test_string_pass_is_kfpack_style(self):
        self.mutate_effect(lambda d: d.update(passes=["pass0.frag"]))
        self.expect("pass")

    def test_json_comment_gives_line_number(self):
        p = self.effect_dir() / "effect.json"
        p.write_text("{\n// no comments\n\"id\": 1}")
        _, d = self.check()
        item = [i for i in d.items if i[1] == "json-syntax"][0]
        self.assertEqual(item[3], 2)
        self.assertIn("No comments", item[4])

    def test_duplicate_json_key(self):
        p = self.dir / "source" / "manifest.json"
        p.write_text(p.read_text().replace('"format": 1,', '"format": 1, "format": 1,'))
        self.expect("json-duplicate-key")

    def test_shader_problems(self):
        f = self.effect_dir() / "pass0.frag"
        f.write_text(f.read_text().replace("uniform float uWarmth;", "uniform vec2 uWarmth;\n#version 100"))
        rules, d = self.rules()
        self.assertTrue({"uniform-type", "shader-directive"} <= rules, d.render())

    def test_unused_param_warns(self):
        self.mutate_effect(lambda d: d["params"].append(
            {"id": "extra", "label": "Extra", "type": "scalar", "default": 0, "min": 0, "max": 1}))
        self.expect("param-unused", "WARN")

    def test_reserved_uniform(self):
        f = self.effect_dir() / "pass0.frag"
        f.write_text(f.read_text() + "\nuniform sampler2D uLut;\n")
        self.expect("uniform-reserved")

    def test_unknown_varying(self):
        f = self.effect_dir() / "pass0.frag"
        f.write_text(f.read_text() + "\nvarying vec2 vFoo;\n")
        self.expect("varying-unknown")

    def test_file_type_and_limits(self):
        (self.dir / "source" / "notes.md").write_text("x")
        self.expect("file-type")

    def test_new_pack_kind_missing(self):
        (self.dir / "source" / "manifest.json").unlink()
        rules, _ = self.rules()
        self.assertIn("pack-kind", rules)


class Build(PackCase):
    def test_build_zip_layout_and_determinism(self):
        out, d = packer.build_pack(self.pack, self.tmp / "dist", self.tmp / "stage")
        self.assertIsNotNone(out, d.render())
        import zipfile
        with zipfile.ZipFile(out) as z:
            names = z.namelist()
        self.assertEqual(names[0], "manifest.json")
        self.assertTrue(all(n == "manifest.json" or n.startswith("effects/") for n in names))
        a = out.read_bytes()
        out2, _ = packer.build_pack(self.pack, self.tmp / "dist2", self.tmp / "stage2")
        self.assertEqual(a, out2.read_bytes(), "builds must be reproducible")

    def test_include_is_expanded_in_shipped_shader(self):
        out, _ = packer.build_pack(self.pack, self.tmp / "dist", self.tmp / "stage")
        import zipfile
        with zipfile.ZipFile(out) as z:
            src = z.read(f"effects/{self.effect_dir().name}/pass0.frag").decode()
        self.assertNotIn("//@include", src)
        self.assertIn("vec3 kfUnpremul", src)

    def test_nothing_written_on_error(self):
        self.jedit("manifest.json", lambda d: d.update(api=9))
        out, d = packer.build_pack(self.pack, self.tmp / "dist", self.tmp / "stage")
        self.assertIsNone(out)
        self.assertFalse((self.tmp / "dist").exists())

    def test_bad_include(self):
        f = self.effect_dir() / "pass0.frag"
        f.write_text(f.read_text().replace("shared/premul.glsl", "shared/missing.glsl"))
        rules, d = self.rules()
        self.assertIn("include", rules)
        self.assertIn("missing.glsl", d.render())


if __name__ == "__main__":
    unittest.main()
