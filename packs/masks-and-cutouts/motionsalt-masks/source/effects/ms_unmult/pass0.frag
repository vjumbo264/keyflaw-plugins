#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;

uniform float uMode;
uniform float uTolerance;
uniform float uSoftness;
uniform float uMix;

// Unmult: alpha = brightest channel (Max RGB), colour = rgb / alpha (colour un-matting).
// Black becomes transparent smoothly, bright glow keeps its full colour.
void main() {
    vec4 c = texture2D(uTexture, vTex);
    vec3 S = c.rgb / max(c.a, 0.0001);                 // straight colour

    float m;
    vec3 outS;
    if (uMode < 0.5) {
        m = max(S.r, max(S.g, S.b));                   // black background
        outS = S / max(m, 0.0001);
    } else {
        float mn = min(S.r, min(S.g, S.b));            // white background
        m = 1.0 - mn;
        outS = (S - vec3(mn)) / max(m, 0.0001);
    }

    float t = clamp(uTolerance * 0.005, 0.0, 0.5);     // crush near-black (near-white) to clear
    float a = clamp((m - t) / max(1.0 - t, 0.001), 0.0, 1.0);
    // kf-lint-ignore: pow-guard a is a non-negative alpha estimate; exponent max(uSoftness, 0.05)
    a = pow(a, max(uSoftness, 0.05)) * c.a;

    vec4 res = vec4(clamp(outS, 0.0, 1.0) * a, a);
    gl_FragColor = mix(res, c, clamp(uMix * 0.01, 0.0, 1.0));
}
