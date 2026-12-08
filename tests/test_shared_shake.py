"""Exercise shared motion helpers in an ephemeral pack, never as a release."""
from unittest import mock, skipUnless

from tests.helpers import PackCase
from tests.test_sim import HEADER, HAVE_SIM, SimCase
from kflib import common

FIXTURE = HEADER + '''
//@include shared/shake.glsl
uniform sampler2D uTexture;
varying vec2 vTex;
uniform vec2 uTexelSize;
uniform float uTime;
uniform float uAmount;
uniform float uWarmth;
void main() {
    float strength = uAmount * kfEaseWindow(fract(uTime * 0.5), 0.12, 0.15);
    float jitter = kfWiggle(uTime, 7.0, 41.0, 0.7);
    vec2 shift = vec2(jitter, kfTimeNoise(uTime * 7.0, 9.0)) * strength * 0.10;
    vec2 at = kfDisplace(vTex, vec2(0.5), shift, 1.0, jitter * strength * 0.04, kfAspect(uTexelSize));
    float edge = clamp(floor((uWarmth + 1.0) * 2.0), 0.0, 3.0);
    vec4 rgb = kfRgbSample(uTexture, at, shift * 0.25, vec2(0.0), shift * -0.25, edge);
    vec4 blur = kfSegmentBlur(uTexture, at - shift, at + shift, edge, 1.0 + strength * 7.0);
    gl_FragColor = mix(rgb, blur, strength * 0.4);
}
'''


class TestSharedShake(PackCase):
    def test_helpers_stage_and_lint(self):
        (self.effect_dir() / 'pass0.frag').write_text(FIXTURE)
        model, d = self.check()
        self.assertIsNotNone(model)
        self.assertEqual(d.items, [], d.render())

    def test_nested_shader_includes_invalidate_simulation_fingerprint(self):
        with mock.patch.object(common, 'REPO', self.tmp):
            shared = self.tmp / 'shared'
            shared.mkdir()
            (shared / 'outer.glsl').write_text('//@include shared/inner.glsl\n')
            inner = shared / 'inner.glsl'
            inner.write_text('// old\n')
            (self.effect_dir() / 'pass0.frag').write_text('//@include shared/outer.glsl\n')
            before = self.pack.source_hash()
            inner.write_text('// new\n')
            self.assertNotEqual(before, self.pack.source_hash())


@skipUnless(HAVE_SIM, 'node + xvfb + tools/sim/node_modules required')
class TestSharedShakeRender(SimCase):
    def test_compile_and_render_helpers_on_opaque_transparent_and_video(self):
        (self.effect_dir() / 'pass0.frag').write_text(FIXTURE)
        rc, log, report, out = self.sim()
        self.assertEqual(rc, 0, log)
        self.assertTrue(report['effects'][0]['animated'])
        self.assertFalse(report['warnings'], report['warnings'])
        self.assertTrue((out / 'demo_pack_animated.gif').exists())
