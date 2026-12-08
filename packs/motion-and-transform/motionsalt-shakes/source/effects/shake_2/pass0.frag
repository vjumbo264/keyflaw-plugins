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
const float kb_uStyle = 0.000000;
const float kb_uStillness = 0.700000;
const float kb_uDrift = 0.300000;
const float kb_uSeed = 0.000000;
const float kb_uXRand = 192.000000;
const float kb_uXWave = 0.000000;
const float kb_uYRand = 96.000000;
const float kb_uYWave = 0.000000;
const float kb_uZRand = 0.000000;
const float kb_uZWave = 0.000000;
const float kb_uZDist = 1.000000;
const float kb_uTRand = 0.000000;
const float kb_uTWave = 0.000000;
const float kb_uRAmp = 1.000000;
const float kb_uGAmp = 1.000000;
const float kb_uBAmp = 1.000000;
const float kb_uRPhase = 0.000000;
const float kb_uGPhase = 0.000000;
const float kb_uBPhase = 0.000000;
const float kb_uRgbRand = 0.000000;
const float kb_uMotionBlur = 0.000000;
const float kb_uBlurLen = 0.500000;
const float kb_uEdgeX = 2.000000;
const float kb_uEdgeY = 2.000000;
const float kb_uTransDir = 0.000000;
const float kb_uAutoTrans = 0.000000;
const float kb_uDissolve = 20.000000;
const float kb_uDissolveEnd = 20.000000;
const float kb_uDissolveTime = 0.000000;
const float kb_uDissolveSpeed = 100.000000;
uniform float uStartTime;













vec4 kbShade(float uT) {
    if ((5.000000 * uAmount * 0.01) < 0.0001) {
        return texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    }
    float aspect = kfAspect(uTexelSize);
    float span = (0.000000 * uDuration / 0.380000) + (0.380000 * uDuration / 0.380000);
    float lt = kfLocalTime(uT, uStartTime, span, 0.0, (uDuration > 0.0001 ? 1.0 : 0.0));
    float lvl = kfEnvLevel(lt, (0.000000 * uDuration / 0.380000), 0.0, (0.380000 * uDuration / 0.380000), 0.0, (uDuration > 0.0001 ? 1.0 : 0.0));
    KfShake s;
    s.amp = (5.000000 * uAmount * 0.01) * lvl; s.freq = (20.000000 * uSpeed * 0.01); s.style = kb_uStyle; s.still = kb_uStillness;
    s.twFreq = (2.000000 * uSpeed * 0.01); s.drift = kb_uDrift; s.bias = 0.0; s.seed = kb_uSeed; s.phase = 0.0;
    s.xRand = kb_uXRand; s.xWave = kb_uXWave; s.yRand = kb_uYRand; s.yWave = kb_uYWave;
    s.randFreq = (1.000000 * uSpeed * 0.01); s.waveFreq = (0.500000 * uSpeed * 0.01);
    s.zRand = kb_uZRand; s.zWave = kb_uZWave; s.zDist = kb_uZDist; s.tRand = kb_uTRand; s.tWave = kb_uTWave;
    s.rAmp = kb_uRAmp; s.gAmp = kb_uGAmp; s.bAmp = kb_uBAmp;
    s.rPhase = kb_uRPhase; s.gPhase = kb_uGPhase; s.bPhase = kb_uBPhase; s.rgbRand = kb_uRgbRand; s.rgbFreq = s.freq;
    s.blurOn = kb_uMotionBlur; s.blurLen = kb_uBlurLen; s.edgeX = kb_uEdgeX; s.edgeY = kb_uEdgeY;

    vec4 c;
    if (s.amp < 0.00001) {
        c = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    } else {
        c = kfShakeRender(uTexture, vTex, s, uT, aspect);
    }

    // Dissolve to transparent (the original dissolves to a second clip; a single-input effect can only reveal what is below).
    float pct = mix(kb_uDissolve, kb_uDissolveEnd, kfMorph(uT - uStartTime, kb_uDissolveTime, 0.0));
    if (kb_uAutoTrans > 0.5) {
        pct = 100.0 * kfMorph(uT - uStartTime, span, 1.0);
    }
    if (kb_uTransDir > 0.5) pct = 100.0 - pct;
    float th = clamp(pct * 0.01, 0.0, 1.0);
    if (th > 0.0001) {
        vec2 p = vec2(vTex.x * aspect, vTex.y) * 18.0 + vec2(7.0, 3.0) * (uT * kb_uDissolveSpeed * 0.5);
        float n = 0.5 + 0.5 * kfFbm2(p, kb_uSeed * 29.0 + 5.0, 2.0, 0.0);
        float soft = 0.06;
        float x = n * (1.0 - 2.0 * soft) + soft;
        float vis = smoothstep(th - soft, th + soft, x);
        c *= vis;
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
