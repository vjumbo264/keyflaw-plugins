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

uniform float uAmount; uniform float uSpeed; uniform float uSeed; uniform float uRandMin; uniform float uBorder;
uniform float uSlideOn; uniform float uSlideAmount; uniform float uSlideTwitches; uniform float uSlideAngle;
uniform float uSlideSpread; uniform float uSlideTendency; uniform float uRgbSplit; uniform float uSlideBlur;
uniform float uSlideSeed; uniform float uSnap;
uniform float uLightOn; uniform float uLightAmount; uniform float uLightTwitches; uniform float uLightMode;
uniform float uLightSeed;
uniform float uEnvMode; uniform float uStartTime; uniform float uRise; uniform float uHold;
uniform float uRelease; uniform float uGap;

// One random slide target for event number idx: direction within +-spread*180 deg of the slide angle, random length.
vec2 twTarget(float idx, float seed) {
    float ii = mod(idx, 2048.0);
    float sd = mod(seed, 127.0);
    float h1 = kfHash21(ii, sd);
    float h2 = kfHash21(ii, sd + 31.0);
    float h3 = kfHash21(ii, sd + 67.0);
    float ang = radians(uSlideAngle) + (h1 * 2.0 - 1.0) * 3.14159265 * clamp(uSlideSpread, 0.0, 1.0);
    float sgn = h3 < 0.5 + 0.5 * uSlideTendency ? 1.0 : -1.0;
    float len = mix(clamp(uRandMin * 0.01, 0.0, 1.0), 1.0, h2);
    return vec2(cos(ang), sin(ang)) * len * sgn;
}

// Slide offset in units of 1 at full strength; events happen `rate` times per second, snap 0 = glide, 1 = quick jump.
vec2 twSlide(float t, float rate, float seed) {
    float tick = t * rate;
    float i0 = floor(tick);
    float f = fract(tick);
    float lo = clamp(uSnap, 0.0, 1.0) * 0.9;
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

void main() {
    float aspect = kfAspect(uTexelSize);
    float span = uRise + uHold + uRelease;
    float lt = kfLocalTime(uTime, uStartTime, span, uGap, uEnvMode);
    float lvl = kfEnvLevel(lt, uRise, uHold, uRelease, 0.0, uEnvMode);
    float total = max(uAmount, 0.0) * 0.01 * lvl;
    float em = uBorder < 0.5 ? 2.0 : (uBorder < 1.5 ? 1.0 : (uBorder < 2.5 ? 3.0 : 0.0));
    float rate = max(uSlideTwitches, 0.0) * max(uSpeed, 0.0) * 0.01;
    float lrate = max(uLightTwitches, 0.0) * max(uSpeed, 0.0) * 0.01;

    float slideMag = uSlideOn > 0.5 ? total * clamp(uSlideAmount * 0.01, 0.0, 1.0) * 0.25 : 0.0;
    float lightMag = uLightOn > 0.5 ? total * max(uLightAmount, 0.0) * 0.01 : 0.0;
    if (slideMag < 0.00001 && lightMag < 0.00001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }

    float shutter = min(clamp(uSlideBlur * 0.01, 0.0, 1.0) * 0.05, 0.4 / max(rate, 0.01));
    float taps = (shutter > 0.0005 && slideMag > 0.00001) ? 8.0 : 1.0;
    float k = clamp(uRgbSplit * 0.01, 0.0, 1.0) * 0.5;
    vec4 acc = vec4(0.0);
    for (int i = 0; i < 8; i++) {
        if (float(i) >= taps) break;
        float dt = taps > 1.5 ? shutter * ((float(i) + 0.5) / taps - 0.5) : 0.0;
        vec2 d = twSlide(uTime + dt, rate, uSeed + uSlideSeed) * slideMag;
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
        float v = twLight(uTime, lrate, uSeed + uLightSeed);
        float g = 1.0;
        if (uLightMode < 0.5) g = 1.0 + v * lightMag;
        else if (uLightMode < 1.5) g = max(1.0 - v * lightMag, 0.0);
        else g = max(1.0 + (2.0 * v - 1.0) * lightMag, 0.0);
        c = kfPremul(kfUnpremul(c) * g, c.a);
    }
    gl_FragColor = c;
}
