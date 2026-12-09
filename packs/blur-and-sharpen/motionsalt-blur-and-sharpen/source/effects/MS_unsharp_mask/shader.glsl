#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform vec2 uTexelSize;
uniform float uAmount;
uniform float uRadius;
uniform float uThreshold;

//@include shared/premul.glsl

// After Effects Unsharp Mask model: Amount in %, Radius = Gaussian sigma in PIXELS, Threshold in 0..255 levels.
// Per channel: diff = base - blur; soft threshold: sign(diff) * max(|diff| - T, 0); out = base + Amount/100 * that.
// The blur is a 7x7 Gaussian-weighted grid. Grid spacing grows with the radius (about sigma / 1.4 px, at least 1 px)
// and a per-pixel jitter hides the grid, so one pass covers radii up to 100 px with 49 taps.
float usIgn(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}

void main() {
    vec4 c = texture2D(uTexture, vTex);
    if (uAmount < 0.01 || c.a < 0.0001) {
        gl_FragColor = c;
        return;
    }
    float sigma = max(uRadius, 0.1);
    float spacing = max(1.0, sigma / 1.4);
    float inv2s2 = 1.0 / (2.0 * sigma * sigma);
    float jitScale = clamp(spacing - 1.0, 0.0, 1.0);
    vec2 jit = vec2(usIgn(gl_FragCoord.xy), usIgn(gl_FragCoord.yx + vec2(17.0, 3.0))) - 0.5;

    vec4 acc = vec4(0.0);
    float wsum = 0.0;
    for (int j = 0; j < 7; j++) {
        for (int i = 0; i < 7; i++) {
            vec2 o = (vec2(float(i) - 3.0, float(j) - 3.0) + jit * jitScale) * spacing;
            float w = exp(-dot(o, o) * inv2s2);
            vec4 t = texture2D(uTexture, clamp(vTex + o * uTexelSize, 0.0, 1.0));
            acc += t * w;
            wsum += w;
        }
    }
    vec4 g = acc / max(wsum, 0.00001);
    vec3 blur = g.rgb / max(g.a, 0.0001);
    vec3 base = kfUnpremul(c);
    vec3 diff = base - blur;
    float T = uThreshold / 255.0;
    vec3 soft = sign(diff) * max(abs(diff) - vec3(T), vec3(0.0));
    vec3 outRgb = base + (uAmount / 100.0) * soft;
    gl_FragColor = kfPremul(outRgb, c.a);
}
