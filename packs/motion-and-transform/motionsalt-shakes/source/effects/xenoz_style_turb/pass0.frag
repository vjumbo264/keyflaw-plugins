#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

//@include shared/shake.glsl
//@include shared/envelope.glsl
//@include shared/noise2.glsl
//@include shared/shakecore.glsl

uniform sampler2D uTexture;
varying vec2 vTex;
uniform float uTime;
uniform vec2 uTexelSize;

// baked preset values (original After Effects preset)
uniform float uAmount;
uniform float uSpeed;
uniform float uDuration;
const float kb_uType = 0.000000;
const float kb_uSize = 80.000000;
const float kb_uSizeEnd = 220.000000;
const float kb_uOffsetX = 0.000000;
const float kb_uOffsetY = 0.000000;
const float kb_uComplexity = 1.000000;
const float kb_uEvolution = 0.000000;
const float kb_uCycle = 0.000000;
const float kb_uCycleRevs = 1.000000;
const float kb_uSeed = 0.000000;
const float kb_uPinning = 0.000000;
const float kb_uEdge = 0.000000;
uniform float uStartTime;
const float kb_uGap = 0.000000;
const float kb_uShape = 0.000000;








float tbPin(vec2 uv, float mode) {
    float band = 0.12;
    float ex = min(uv.x, 1.0 - uv.x);
    float ey = min(uv.y, 1.0 - uv.y);
    if (mode < 0.5) return 1.0;
    if (mode < 1.5) return smoothstep(0.0, band, min(ex, ey));
    if (mode < 2.5) return smoothstep(0.0, band, ex);
    if (mode < 3.5) return smoothstep(0.0, band, ey);
    if (mode < 4.5) return smoothstep(0.0, band, uv.x);
    if (mode < 5.5) return smoothstep(0.0, band, 1.0 - uv.x);
    if (mode < 6.5) return smoothstep(0.0, band, 1.0 - uv.y);
    return smoothstep(0.0, band, uv.y);
}

vec4 kbShade(float uT) {
    float aspect = kfAspect(uTexelSize);
    float refW = kfRefWidth();
    float span = (0.000000 * uDuration / 1.770000) + (0.000000 * uDuration / 1.770000) + (1.770000 * uDuration / 1.770000);
    float lt = kfLocalTime(uT, uStartTime, span, kb_uGap, (uDuration > 0.0001 ? 1.0 : 0.0));
    float lvl = kfEnvLevel(lt, (0.000000 * uDuration / 1.770000), (0.000000 * uDuration / 1.770000), (1.770000 * uDuration / 1.770000), kb_uShape, (uDuration > 0.0001 ? 1.0 : 0.0));
    float amount = (30.000000 * uAmount * 0.01) * lvl;
    if (amount < 0.00001) {
        return texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    }
    float mp = kfMorph(lt, (uDuration > 0.0001 ? 1.770000 * uDuration / 1.770000 : 1.770000), kb_uShape);
    float size = max(mix(kb_uSize, kb_uSizeEnd, mp), 1.0);
    vec2 px = vec2(vTex.x * refW, vTex.y * refW / max(aspect, 0.0001));
    float smoother = (kb_uType > 2.5 && kb_uType < 5.5) ? 1.0 : 0.0;
    vec2 q = px / size + vec2(kb_uOffsetX, kb_uOffsetY);
    if (kb_uType > 7.5) q = q.yx;

    float e = kb_uEvolution + (3.000000 * uSpeed * 0.01) * uT;
    float cyc = max(floor(kb_uCycleRevs + 0.5), 1.0);
    float e0 = floor(e);
    float ef = e - e0;
    float ia = kb_uCycle > 0.5 ? mod(e0, cyc) : mod(e0, 64.0);
    float ib = kb_uCycle > 0.5 ? mod(e0 + 1.0, cyc) : mod(e0 + 1.0, 64.0);
    float sA = kb_uSeed + ia * 11.0;
    float sB = kb_uSeed + ib * 11.0;
    float w = kfFade(ef, smoother);
    float n1 = kfFbm2(q, sA, kb_uComplexity, smoother);
    float n2 = kfFbm2(q + vec2(41.7, 23.3), sA + 57.0, kb_uComplexity, smoother);
    if (ef > 0.0001) {
        n1 = mix(n1, kfFbm2(q, sB, kb_uComplexity, smoother), w);
        n2 = mix(n2, kfFbm2(q + vec2(41.7, 23.3), sB + 57.0, kb_uComplexity, smoother), w);
    }

    vec2 centered = (vTex - 0.5) * 2.0;
    vec2 d = vec2(n1, n2);
    if (kb_uType > 0.5 && kb_uType < 1.5) d = centered * n1;
    else if (kb_uType > 1.5 && kb_uType < 2.5) d = vec2(-centered.y, centered.x) * n1;
    else if (kb_uType > 3.5 && kb_uType < 4.5) d = centered * n1;
    else if (kb_uType > 4.5 && kb_uType < 5.5) d = vec2(-centered.y, centered.x) * n1;
    else if (kb_uType > 5.5 && kb_uType < 6.5) d = vec2(0.0, n1);
    else if (kb_uType > 6.5 && kb_uType < 7.5) d = vec2(n1, 0.0);
    else if (kb_uType > 7.5) d = vec2(n2, n1);

    float mask = tbPin(vTex, kb_uPinning);
    vec2 dUv = vec2(d.x, d.y * aspect) * (amount * mask / max(refW, 1.0));
    return kfWrapSample(uTexture, vTex + dUv, kb_uEdge, kb_uEdge);
}

// ---- motion blur: temporal supersampling over the shutter interval (shared by every effect) ----
uniform float uMotionBlur;
float kbIgn(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); // kf-lint-ignore: res-literal interleaved gradient noise constants
}
void main() {
    float mb = clamp(uMotionBlur, 0.0, 300.0) * 0.01;
    if (mb < 0.001) {
        gl_FragColor = kbShade(uTime);
        return;
    }
    // 100 % = 1/48 s shutter (180 degrees at 24 fps). 6..16 taps, stratified with per-pixel jitter.
    float taps = floor(mix(6.0, 16.0, clamp(mb, 0.0, 1.0)) + 0.5);
    float shutter = mb * 0.0208333;
    float j = kbIgn(vTex / max(uTexelSize, vec2(0.00001)));
    vec4 acc = vec4(0.0);
    for (int i = 0; i < 16; i++) {
        if (float(i) >= taps) break;
        float f = (float(i) + j) / max(taps, 1.0) - 0.5;
        acc += kbShade(uTime + shutter * f);
    }
    gl_FragColor = acc / max(taps, 1.0);
}
