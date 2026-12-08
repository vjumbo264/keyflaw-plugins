#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

//@include shared/shake.glsl
//@include shared/envelope.glsl
//@include shared/shakecore.glsl

uniform sampler2D uTexture;
varying vec2 vTex;
uniform float uTime;
uniform vec2 uTexelSize;

// baked preset values (original After Effects preset)
uniform float uAmount;
uniform float uSpeed;
uniform float uDuration;
const float kb_uSeed = 0.000000;
const float kb_uRandMin = 0.000000;
const float kb_uBorder = 0.000000;
const float kb_uSlideOn = 1.000000;
const float kb_uSlideAmount = 20.000000;
const float kb_uSlideTwitches = 1.000000;
const float kb_uSlideAngle = 0.000000;
const float kb_uSlideSpread = 1.000000;
const float kb_uSlideTendency = 0.000000;
const float kb_uRgbSplit = 78.000000;
const float kb_uSlideBlur = 0.000000;
const float kb_uSlideSeed = 254.000000;
const float kb_uSnap = 0.500000;
const float kb_uLightOn = 0.000000;
const float kb_uLightAmount = 25.000000;
const float kb_uLightTwitches = 1.000000;
const float kb_uLightMode = 0.000000;
const float kb_uLightSeed = 0.000000;
uniform float uStartTime;
const float kb_uGap = 0.000000;










// One random slide target for event number idx: direction within +-spread*180 deg of the slide angle, random length.
vec2 twTarget(float idx, float seed) {
    float ii = mod(idx, 2048.0);
    float sd = mod(seed, 127.0);
    float h1 = kfHash21(ii, sd);
    float h2 = kfHash21(ii, sd + 31.0);
    float h3 = kfHash21(ii, sd + 67.0);
    float ang = radians(kb_uSlideAngle) + (h1 * 2.0 - 1.0) * 3.14159265 * clamp(kb_uSlideSpread, 0.0, 1.0);
    float sgn = h3 < 0.5 + 0.5 * kb_uSlideTendency ? 1.0 : -1.0;
    float len = mix(clamp(kb_uRandMin * 0.01, 0.0, 1.0), 1.0, h2);
    return vec2(cos(ang), sin(ang)) * len * sgn;
}

// Slide offset in units of 1 at full strength; events happen `rate` times per second, snap 0 = glide, 1 = quick jump.
vec2 twSlide(float t, float rate, float seed) {
    float tick = t * rate;
    float i0 = floor(tick);
    float f = fract(tick);
    float lo = clamp(kb_uSnap, 0.0, 1.0) * 0.9;
    float k = clamp((f - lo) / max(1.0 - lo, 0.05), 0.0, 1.0);
    k = k * k * (3.0 - 2.0 * k);
    return mix(twTarget(i0, seed), twTarget(i0 + 1.0, seed), k);
}

float twLight(float t, float rate, float seed) {
    float tick = t * rate;
    float i0 = floor(tick);
    float f = fract(tick);
    float k = f * f * (3.0 - 2.0 * f);
    float a = kfHash21(mod(i0, 2048.0), mod(seed, 127.0) + 101.0);
    float b = kfHash21(mod(i0 + 1.0, 2048.0), mod(seed, 127.0) + 101.0);
    return mix(a, b, k);
}

vec4 kbShade(float uT) {
    float aspect = kfAspect(uTexelSize);
    float span = (0.000000 * uDuration / 0.330000) + (0.000000 * uDuration / 0.330000) + (0.330000 * uDuration / 0.330000);
    float lt = kfLocalTime(uT, uStartTime, span, kb_uGap, (uDuration > 0.0001 ? 1.0 : 0.0));
    float lvl = kfEnvLevel(lt, (0.000000 * uDuration / 0.330000), (0.000000 * uDuration / 0.330000), (0.330000 * uDuration / 0.330000), 0.0, (uDuration > 0.0001 ? 1.0 : 0.0));
    float total = max((100.000000 * uAmount * 0.01), 0.0) * 0.01 * lvl;
    float em = kb_uBorder < 0.5 ? 2.0 : (kb_uBorder < 1.5 ? 1.0 : (kb_uBorder < 2.5 ? 3.0 : 0.0));
    float rate = max(kb_uSlideTwitches, 0.0) * max((150.000000 * uSpeed * 0.01), 0.0) * 0.01;
    float lrate = max(kb_uLightTwitches, 0.0) * max((150.000000 * uSpeed * 0.01), 0.0) * 0.01;

    float slideMag = kb_uSlideOn > 0.5 ? total * clamp(kb_uSlideAmount * 0.01, 0.0, 1.0) * 0.25 : 0.0;
    float lightMag = kb_uLightOn > 0.5 ? total * max(kb_uLightAmount, 0.0) * 0.01 : 0.0;
    if (slideMag < 0.00001 && lightMag < 0.00001) {
        return texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    }

    float shutter = min(clamp(kb_uSlideBlur * 0.01, 0.0, 1.0) * 0.05, 0.4 / max(rate, 0.01));
    float taps = (shutter > 0.0005 && slideMag > 0.00001) ? 8.0 : 1.0;
    float k = clamp(kb_uRgbSplit * 0.01, 0.0, 1.0) * 0.5;
    vec4 acc = vec4(0.0);
    for (int i = 0; i < 8; i++) {
        if (float(i) >= taps) break;
        float dt = taps > 1.5 ? shutter * ((float(i) + 0.5) / taps - 0.5) : 0.0;
        vec2 d = twSlide(uT + dt, rate, kb_uSeed + kb_uSlideSeed) * slideMag;
        vec2 shift = vec2(d.x / max(aspect, 0.0001), d.y);
        if (k < 0.0001) {
            acc += kfWrapSample(uTexture, vTex - shift, em, em);
        } else {
            vec4 cr = kfWrapSample(uTexture, vTex - shift * (1.0 + k), em, em);
            vec4 cg = kfWrapSample(uTexture, vTex - shift, em, em);
            vec4 cb = kfWrapSample(uTexture, vTex - shift * (1.0 - k), em, em);
            acc += kfPremul(vec3(kfUnpremul(cr).r, kfUnpremul(cg).g, kfUnpremul(cb).b), cg.a);
        }
    }
    vec4 c = acc / max(taps, 1.0);

    if (lightMag > 0.00001) {
        float v = twLight(uT, lrate, kb_uSeed + kb_uLightSeed);
        float g = 1.0;
        if (kb_uLightMode < 0.5) g = 1.0 + v * lightMag;
        else if (kb_uLightMode < 1.5) g = max(1.0 - v * lightMag, 0.0);
        else g = max(1.0 + (2.0 * v - 1.0) * lightMag, 0.0);
        c = kfPremul(kfUnpremul(c) * g, c.a);
    }
    return c;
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
