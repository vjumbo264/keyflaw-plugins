#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

// Pass 0 (quarter size): keep the bright parts, blur them with a golden-angle spiral of taps.
//@include shared/premul.glsl
//@include shared/wrap.glsl

uniform sampler2D uTexture;
varying vec2 vTex;
uniform vec2 uTexelSize;

uniform float uRadius;
uniform float uThreshold;


void main() {
    float aspect = kfAspect(uTexelSize);                    // width / height
    float r = 0.02 + 0.10 * clamp(uRadius, 0.0, 1.0);       // fraction of frame height: resolution independent
    float thr = clamp(uThreshold, 0.0, 0.95);
    vec4 acc = vec4(0.0);
    for (int i = 0; i < 16; i++) {
        float fi = float(i);
        float ang = fi * 2.39996;
        float rad = sqrt(max((fi + 0.5) * 0.0625, 0.0));    // 0.0625 = 1 / 16 taps (loop bound must stay a literal)
        vec2 off = vec2(cos(ang) / max(aspect, 0.0001), sin(ang)) * rad * r;
        vec4 c = texture2D(uTexture, kfMirror(vTex + off));
        float luma = dot(kfUnpremul(c), vec3(0.2126, 0.7152, 0.0722));
        float w = smoothstep(thr, thr + 0.05, luma);
        acc += c * w;
    }
    gl_FragColor = acc * 0.0625;
}
