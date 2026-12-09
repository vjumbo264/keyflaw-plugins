#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform float uPreview;
uniform float uShowClip;
uniform float uMInBlack;
uniform float uMInWhite;
uniform float uMGamma;
uniform float uMOutBlack;
uniform float uMOutWhite;
uniform float uRInBlack;
uniform float uRInWhite;
uniform float uRGamma;
uniform float uROutBlack;
uniform float uROutWhite;
uniform float uGInBlack;
uniform float uGInWhite;
uniform float uGGamma;
uniform float uGOutBlack;
uniform float uGOutWhite;
uniform float uBInBlack;
uniform float uBInWhite;
uniform float uBGamma;
uniform float uBOutBlack;
uniform float uBOutWhite;
uniform float uAInBlack;
uniform float uAInWhite;
uniform float uAGamma;
uniform float uAOutBlack;
uniform float uAOutWhite;

// After Effects style levels on one 0..1 value. Input/Output are 0..255; gamma > 1 brightens midtones.
float levels1(float v, float inB, float inW, float gam, float outB, float outW) {
    float ib = inB / 255.0;
    float iw = inW / 255.0;
    float ob = outB / 255.0;
    float ow = outW / 255.0;
    float t = clamp((v - ib) / max(iw - ib, 0.0001), 0.0, 1.0);
    // kf-lint-ignore: pow-guard t is clamped to 0..1 earlier in the function
    t = pow(t, 1.0 / max(gam, 0.0001));
    return ob + (ow - ob) * t;
}

void main() {
    vec4 base = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    vec3 rgb = base.rgb / max(base.a, 0.0001);

    // master RGB levels on all three channels first, then each channel on its own
    rgb.r = levels1(rgb.r, uMInBlack, uMInWhite, uMGamma, uMOutBlack, uMOutWhite);
    rgb.g = levels1(rgb.g, uMInBlack, uMInWhite, uMGamma, uMOutBlack, uMOutWhite);
    rgb.b = levels1(rgb.b, uMInBlack, uMInWhite, uMGamma, uMOutBlack, uMOutWhite);
    rgb.r = levels1(rgb.r, uRInBlack, uRInWhite, uRGamma, uROutBlack, uROutWhite);
    rgb.g = levels1(rgb.g, uGInBlack, uGInWhite, uGGamma, uGOutBlack, uGOutWhite);
    rgb.b = levels1(rgb.b, uBInBlack, uBInWhite, uBGamma, uBOutBlack, uBOutWhite);
    float a = levels1(base.a, uAInBlack, uAInWhite, uAGamma, uAOutBlack, uAOutWhite);

    // clipping warning: highlights pushed to pure white turn red, shadows pushed to pure black turn blue
    if (uShowClip > 0.5) {
        float hi = step(0.999, max(rgb.r, max(rgb.g, rgb.b)));
        float lo = step(max(rgb.r, max(rgb.g, rgb.b)), 0.001);
        rgb = mix(rgb, vec3(1.0, 0.0, 0.0), 0.7 * hi);
        rgb = mix(rgb, vec3(0.0, 0.2, 1.0), 0.7 * lo);
    }

    // single-channel previews show what that channel looks like after levels
    if (uPreview > 0.5) {
        if (uPreview < 1.5) {
            gl_FragColor = vec4(vec3(rgb.r) * a, a);
        } else if (uPreview < 2.5) {
            gl_FragColor = vec4(vec3(rgb.g) * a, a);
        } else if (uPreview < 3.5) {
            gl_FragColor = vec4(vec3(rgb.b) * a, a);
        } else {
            gl_FragColor = vec4(vec3(a), 1.0);
        }
        return;
    }
    gl_FragColor = vec4(rgb * a, a);
}
