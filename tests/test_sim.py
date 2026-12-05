"""Simulator tests. They run the real headless-gl simulator, so they are skipped when node, xvfb-run or
tools/sim/node_modules are missing (CI installs them, see .github/workflows/ci.yml)."""
import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

from tests.helpers import PackCase, ROOT

HAVE_SIM = bool(shutil.which("node")) and (ROOT / "tools" / "sim" / "node_modules" / "gl").exists() \
    and (bool(shutil.which("xvfb-run")) or bool(__import__("os").environ.get("DISPLAY")))

HEADER = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n"


@unittest.skipUnless(HAVE_SIM, "node + xvfb + tools/sim/node_modules required")
class SimCase(PackCase):
    def sim(self, *extra):
        out = self.tmp / "out"
        r = subprocess.run([sys.executable, str(ROOT / "tools" / "kf.py"), "sim", str(self.dir), "--skip-validate",
                            "--out", str(out), *extra], capture_output=True, text=True)
        rep = out / self.dir.name / "report.json"
        report = json.loads(rep.read_text()) if rep.exists() else None
        return r.returncode, r.stdout + r.stderr, report, out / self.dir.name

    def shader(self, body, uniforms="uniform sampler2D uTexture;\nvarying vec2 vTex;\nuniform float uAmount;\nuniform float uWarmth;\n"):
        (self.effect_dir() / "pass0.frag").write_text(HEADER + uniforms + "void main() {\n" + body + "\n}\n")

    def fail_rules(self, report):
        return {f["rule"] for f in report["failures"]}


class TestSimBasics(SimCase):
    def test_good_pack_passes_and_writes_outputs(self):
        rc, out, rep, d = self.sim()
        self.assertEqual(rc, 0, out)
        self.assertEqual(rep["result"], "passed")
        self.assertEqual(rep["version"], "0.1.0")
        self.assertTrue((d / "demo_pack_landscape.png").exists())
        self.assertTrue((d / "demo_pack_portrait.png").exists())
        self.assertTrue((d / "report.md").exists())
        # states: default, min, max, newInstance, thumbnail, 2 presets
        self.assertEqual(len(rep["effects"][0]["states"]), 7)
        self.assertEqual(sorted(rep["references_missing"]), ["demo_pack_landscape.png", "demo_pack_portrait.png"])

    def test_compile_error_fails_with_file(self):
        self.shader("gl_FragColor = vec4(2 * 1.0);")
        rc, out, rep, _ = self.sim()
        self.assertEqual(rc, 1, out)
        self.assertIn("compile", self.fail_rules(rep))
        self.assertIn("pass0.frag", json.dumps(rep["failures"]))

    def test_nan_output_fails(self):
        self.shader("float z = uAmount * 0.0;\ngl_FragColor = vec4(vec3(z / z), 1.0);")
        rc, out, rep, _ = self.sim()
        self.assertEqual(rc, 1, out)
        self.assertIn("nan-inf", self.fail_rules(rep))

    def test_blank_output_fails_and_allowBlank_permits(self):
        self.shader("gl_FragColor = vec4(0.0);")
        rc, out, rep, _ = self.sim()
        self.assertEqual(rc, 1, out)
        self.assertIn("blank-output", self.fail_rules(rep))
        (self.dir / "test.json").write_text(json.dumps({"allowBlank": ["demo_pack"]}))
        rc, out, rep, _ = self.sim()
        self.assertEqual(rc, 0, out)

    def test_premultiplied_violation_is_warning_not_failure(self):
        self.shader("vec4 c = texture2D(uTexture, vTex);\ngl_FragColor = vec4(1.0, 1.0, 1.0, c.a * 0.5);")
        rc, out, rep, _ = self.sim()
        self.assertEqual(rc, 0, out)
        self.assertTrue(any("not premultiplied" in w["message"] for w in rep["warnings"]))

    def test_animated_effect_writes_gif(self):
        self.shader("vec4 c = texture2D(uTexture, vTex);\nfloat s = 0.5 + 0.5 * sin(uTime * 3.0 + vTex.x * 6.0);\n"
                    "gl_FragColor = vec4(c.rgb * mix(0.4, 1.0, s), c.a);",
                    "uniform sampler2D uTexture;\nvarying vec2 vTex;\nuniform float uTime;\n")
        rc, out, rep, d = self.sim()
        self.assertEqual(rc, 0, out)
        self.assertTrue((d / "demo_pack_animated.gif").exists())
        self.assertTrue(rep["effects"][0]["animated"])

    def test_static_effect_has_no_gif(self):
        rc, out, rep, d = self.sim()
        self.assertFalse((d / "demo_pack_animated.gif").exists())


class TestSimMultiPass(SimCase):
    def test_two_pass_with_scale_prevpass_and_float_target(self):
        eff = self.effect_dir()
        (eff / "pass0.frag").write_text(HEADER + "uniform sampler2D uTexture;\nvarying vec2 vTex;\nuniform vec2 uTexelSize;\n"
            "void main() {\n gl_FragColor = (texture2D(uTexture, vTex + uTexelSize) + texture2D(uTexture, vTex - uTexelSize)) * 0.5;\n}\n")
        (eff / "pass1.frag").write_text(HEADER + "uniform sampler2D uOriginal;\nuniform sampler2D uPrev;\nvarying vec2 vTex;\nuniform float uAmount;\nuniform float uWarmth;\n"
            "void main() {\n vec4 o = texture2D(uOriginal, vTex);\n vec4 b = texture2D(uPrev, vTex);\n"
            " gl_FragColor = mix(o, b, clamp(uAmount, 0.0, 1.0)) + vec4(0.0 * uWarmth);\n}\n")

        def edit(d):
            d["passes"] = [{"shader": "pass0.frag", "scale": 0.25, "floatTarget": True},
                           {"shader": "pass1.frag", "prevPass": 0}]
        self.jedit("effects/%s/effect.json" % eff.name, edit)
        rc, out, rep, _ = self.sim()
        self.assertEqual(rc, 0, out)
        self.assertEqual(rep["effects"][0]["passes"], 2)

    def test_requiredParam_skips_pass_without_breaking(self):
        eff = self.effect_dir()
        (eff / "pass1.frag").write_text(HEADER + "uniform sampler2D uTexture;\nvarying vec2 vTex;\nuniform float uWarmth;\n"
            "void main() {\n gl_FragColor = texture2D(uTexture, vTex) + vec4(0.0 * uWarmth);\n}\n")

        def edit(d):
            d["passes"].append({"shader": "pass1.frag", "requiredParam": "warmth", "requiredMinimum": 0.5})
        self.jedit("effects/%s/effect.json" % eff.name, edit)
        rc, out, rep, _ = self.sim()
        self.assertEqual(rc, 0, out)


class TestSimReferences(SimCase):
    def test_approve_then_compare_then_detect_change(self):
        rc, out, rep, d = self.sim("--approve")
        self.assertEqual(rc, 0, out)
        self.assertTrue((self.dir / "references" / "demo_pack_landscape.png").exists())
        self.assertEqual(rep["references_missing"], [])
        rc, out, rep, d = self.sim()
        self.assertEqual(rc, 0, out)
        self.assertEqual(len(rep["references_compared"]), 2)
        self.assertTrue(all(c["ok"] for c in rep["references_compared"]))
        # a visible change must be caught
        self.shader("vec4 c = texture2D(uTexture, vTex);\ngl_FragColor = vec4(1.0 - c.rgb * c.a, c.a) + vec4(0.0 * (uAmount + uWarmth));")
        rc, out, rep, d = self.sim()
        self.assertEqual(rc, 1, out)
        self.assertIn("reference-mismatch", self.fail_rules(rep))
        self.assertTrue((d / "demo_pack_landscape_diff.png").exists())

    def test_approve_refused_when_failing(self):
        self.shader("gl_FragColor = vec4(0.0);")
        rc, out, rep, d = self.sim("--approve")
        self.assertEqual(rc, 1, out)
        self.assertFalse((self.dir / "references").exists() and any((self.dir / "references").glob("*.png")))

    def test_require_references_fails_when_missing(self):
        rc, out, rep, _ = self.sim("--require-references")
        self.assertEqual(rc, 1, out)
        self.assertIn("reference-missing", self.fail_rules(rep))


class TestSimKfpack(SimCase):
    fmt = "kfpack"

    def test_kfpack_passes(self):
        rc, out, rep, d = self.sim()
        self.assertEqual(rc, 0, out)
        self.assertEqual(rep["kind"], "kfpack")


if __name__ == "__main__":
    unittest.main()
