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
const float kb_uStyle = 0.000000;
const float kb_uStillness = 0.700000;
const float kb_uDrift = 0.300000;
const float kb_uCenterBias = 0.000000;
const float kb_uSeed = 0.268000;
const float kb_uPhase = 0.000000;
const float kb_uXRand = 80.000000;
const float kb_uXWave = 0.000000;
const float kb_uYRand = 150.000000;
const float kb_uYWave = 0.000000;
const float kb_uZRand = 5.000000;
const float kb_uZWave = 0.000000;
const float kb_uZDist = 1.000000;
const float kb_uTRand = 2.500000;
const float kb_uTWave = 0.000000;
const float kb_uRAmp = 1.000000;
const float kb_uGAmp = 1.000000;
const float kb_uBAmp = 1.000000;
const float kb_uRPhase = 0.000000;
const float kb_uGPhase = 0.000000;
const float kb_uBPhase = 0.000000;
const float kb_uRgbRand = 0.000000;
const float kb_uMotionBlur = 0.000000;
const float kb_uBlurLen = 1.000000;
const float kb_uEdgeX = 2.000000;
const float kb_uEdgeY = 2.000000;
uniform float uStartTime;
const float kb_uGap = 0.000000;












vec4 kbShade(float uT) {
    float aspect = kfAspect(uTexelSize);
    float span = (0.000000 * uDuration / 0.480000) + (0.000000 * uDuration / 0.480000) + (0.480000 * uDuration / 0.480000);
    float lt = kfLocalTime(uT, uStartTime, span, kb_uGap, (uDuration > 0.0001 ? 1.0 : 0.0));
    float lvl = kfEnvLevel(lt, (0.000000 * uDuration / 0.480000), (0.000000 * uDuration / 0.480000), (0.480000 * uDuration / 0.480000), 0.0, (uDuration > 0.0001 ? 1.0 : 0.0));
    KfShake s;
    s.amp = (5.000000 * uAmount * 0.01) * lvl; s.freq = (20.000000 * uSpeed * 0.01); s.style = kb_uStyle; s.still = kb_uStillness;
    s.twFreq = (2.000000 * uSpeed * 0.01); s.drift = kb_uDrift; s.bias = kb_uCenterBias; s.seed = kb_uSeed; s.phase = kb_uPhase;
    s.xRand = kb_uXRand; s.xWave = kb_uXWave; s.yRand = kb_uYRand; s.yWave = kb_uYWave;
    s.randFreq = (1.000000 * uSpeed * 0.01); s.waveFreq = (0.500000 * uSpeed * 0.01);
    s.zRand = kb_uZRand; s.zWave = kb_uZWave; s.zDist = kb_uZDist; s.tRand = kb_uTRand; s.tWave = kb_uTWave;
    s.rAmp = kb_uRAmp; s.gAmp = kb_uGAmp; s.bAmp = kb_uBAmp;
    s.rPhase = kb_uRPhase; s.gPhase = kb_uGPhase; s.bPhase = kb_uBPhase; s.rgbRand = kb_uRgbRand; s.rgbFreq = (2.000000 * uSpeed * 0.01);
    s.blurOn = kb_uMotionBlur; s.blurLen = kb_uBlurLen; s.edgeX = kb_uEdgeX; s.edgeY = kb_uEdgeY;
    if (s.amp < 0.00001) {
        return texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    }
    return kfShakeRender(uTexture, vTex, s, uT, aspect);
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
