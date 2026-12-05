import unittest

from tests.helpers import Diags
from kflib.lint import lint_shader

HDR = """#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTexture; varying vec2 vTex; uniform float uA; uniform vec2 uTexelSize;
"""


def lint(body, hdr=HDR):
    d = Diags()
    lint_shader("t.frag", hdr + body, None, d)
    return {(i[1]) for i in d.items if i[0] == "ERROR"}, {(i[1]) for i in d.items if i[0] == "WARN"}, d


class LintRules(unittest.TestCase):
    def ok(self, body):
        e, w, d = lint(body)
        self.assertEqual(e, set(), d.render())

    def bad(self, body, rule):
        e, w, d = lint(body)
        self.assertIn(rule, e, d.render())

    def test_clean_shader(self):
        self.ok("const int N = 8;\nvoid main(){ vec4 a = vec4(0.0); for (int i = 0; i < 8; i++) { "
                "a += texture2D(uTexture, clamp(vTex + float(i) * uTexelSize, 0.0, 1.0)); } gl_FragColor = a / float(N); }")

    def test_precision(self):
        self.bad("void main(){ gl_FragColor = vec4(1.0); }", "precision-highp") if False else None
        e, _, d = lint("void main(){ gl_FragColor = vec4(1.0); }", hdr="uniform float q;\n")
        self.assertIn("precision-highp", e)
        e, _, d = lint("mediump float z;\nvoid main(){ gl_FragColor = vec4(1.0); }")
        self.assertIn("precision-highp", e)

    def test_sin_hash(self):
        self.bad("float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }\nvoid main(){}", "hash-sin")

    def test_sin_waves_are_fine(self):
        self.ok("void main(){ float w = sin(vTex.y * 20.0 + uA) * 0.01; gl_FragColor = vec4(w); }")

    def test_resolution_literals(self):
        self.bad("void main(){ float k = 1920.0; gl_FragColor = vec4(k); }", "res-literal")
        self.bad("void main(){ float k = 1.0 / 512.0; gl_FragColor = vec4(k); }", "res-texel-literal")

    def test_division(self):
        self.bad("void main(){ gl_FragColor = vec4(1.0 / uA); }", "div-guard")
        self.ok("void main(){ gl_FragColor = vec4(1.0 / max(uA, 0.0001)); }")
        self.ok("void main(){ float z = max(uA, 0.1); gl_FragColor = vec4(1.0 / z); }")
        self.ok("void main(){ gl_FragColor = vec4(uA / 2.0); }")
        self.ok("void main(){ float d = length(vTex - 0.5); vec2 v = (d > 0.0001) ? (vTex - 0.5) / d : vec2(0.0); "
                "gl_FragColor = vec4(v, 0.0, 1.0); }")
        self.bad("void main(){ float d = length(vTex - 0.5); gl_FragColor = vec4((vTex - 0.5) / d, 0.0, 1.0); }", "div-guard")

    def test_pow_sqrt_log(self):
        self.bad("void main(){ gl_FragColor = vec4(pow(uA, 2.0)); }", "pow-guard")
        self.ok("void main(){ gl_FragColor = vec4(pow(max(uA, 0.0), 2.0)); }")
        self.bad("void main(){ gl_FragColor = vec4(sqrt(uA - 1.0)); }", "sqrt-guard")
        self.ok("void main(){ gl_FragColor = vec4(sqrt(dot(vTex, vTex))); }")
        self.bad("void main(){ gl_FragColor = vec4(log(uA)); }", "log-guard")

    def test_normalize(self):
        self.bad("void main(){ gl_FragColor = vec4(normalize(vTex - 0.5), 0.0, 1.0); }", "normalize-guard")
        self.ok("void main(){ gl_FragColor = vec4(normalize(vTex - 0.5 + 1e-5), 0.0, 1.0); }")

    def test_sampling(self):
        self.bad("void main(){ gl_FragColor = texture2D(uTexture, vTex * 2.0); }", "sample-guard")
        self.ok("void main(){ gl_FragColor = texture2D(uTexture, vTex); }")
        self.ok("void main(){ vec2 uv = vTex * 2.0; uv = 1.0 - abs(mod(uv, 2.0) - 1.0); gl_FragColor = texture2D(uTexture, uv); }")
        self.bad("void main(){ vec2 uv = clamp(vTex, 0.0, 1.0); uv += 0.3; gl_FragColor = texture2D(uTexture, uv); }", "sample-guard")

    def test_loops(self):
        self.bad("void main(){ for (int i = 0; i < 300; i++) { } gl_FragColor = vec4(1.0); }", "loop-cap")
        self.bad("void main(){ for (int i = 0; i < 20; i++) { for (int j = 0; j < 20; j++) { } } gl_FragColor = vec4(1.0); }", "loop-total")
        self.bad("void main(){ int n = 3; for (int i = 0; i < n; i++) { } gl_FragColor = vec4(1.0); }", "loop-bound")
        self.bad("void main(){ int i = 0; while (i < 3) { i++; } gl_FragColor = vec4(1.0); }", "loop-while")
        _, w, _ = lint("void main(){ for (int i = 0; i < 100; i++) { } gl_FragColor = vec4(1.0); }")
        self.assertIn("loop-cap", w)

    def test_ignore_directive(self):
        self.ok("void main(){\n// kf-lint-ignore: div-guard divisor is a compile-time constant here\n"
                "gl_FragColor = vec4(1.0 / uA); }")

    def test_const_int_bound_is_refused(self):
        # REAL PHONE FAILURE (2026-12-05): Keyflaw said "for loop condition must compare 'i' with a constant"
        # for `i < TAPS` with `const int TAPS = 16;`. Only numeric literals pass.
        self.bad("const int TAPS = 20;\nvoid main(){ float s = 0.0; for (int i = 0; i < TAPS; i++) "
                 "{ s += (float(i) + 0.5) / float(TAPS); } gl_FragColor = vec4(s); }", "loop-bound")

    def test_literal_bound_with_const_for_math_is_ok(self):
        self.ok("const int TAPS = 20;\nvoid main(){ float s = 0.0; for (int i = 0; i < 20; i++) "
                "{ s += (float(i) + 0.5) / float(TAPS); } gl_FragColor = vec4(s); }")


class SharedSnippets(unittest.TestCase):
    def test_shared_files_are_lint_clean(self):
        from kflib.common import expand_includes, REPO
        for name in ("hash", "wrap", "premul"):
            text = (REPO / "shared" / f"{name}.glsl").read_text()
            d = Diags()
            lint_shader(f"shared/{name}.glsl", HDR + text + "\nvoid main(){ gl_FragColor = vec4(1.0); }", None, d)
            self.assertEqual(d.errors, [], d.render())


if __name__ == "__main__":
    unittest.main()
