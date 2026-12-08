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
const float kb_uStyle = 0.000000;
const float kb_uStillness = 0.700000;
const float kb_uDrift = 0.300000;
const float kb_uCenterBias = 0.000000;
const float kb_uSeed = 0.000000;
const float kb_uPhase = 0.000000;
const float kb_uXRand = 11.000000;
const float kb_uXWave = 13.000000;
const float kb_uYRand = 5.000000;
const float kb_uYWave = 2.000000;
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
const float kb_uBlurLen = 1.000000;
const float kb_uEdgeX = 2.000000;
const float kb_uEdgeY = 2.000000;
const float kb_uEnvMode = 0.000000;
const float kb_uStartTime = 0.000000;
const float kb_uRise = 0.000000;
const float kb_uHold = 0.000000;
const float kb_uRelease = 0.500000;
const float kb_uGap = 0.000000;












void main() {
    float aspect = kfAspect(uTexelSize);
    float span = kb_uRise + kb_uHold + kb_uRelease;
    float lt = kfLocalTime(uTime, kb_uStartTime, span, kb_uGap, kb_uEnvMode);
    float lvl = kfEnvLevel(lt, kb_uRise, kb_uHold, kb_uRelease, 0.0, kb_uEnvMode);
    KfShake s;
    s.amp = (2.000000 * uAmount * 0.01) * lvl; s.freq = (2.000000 * uSpeed * 0.01); s.style = kb_uStyle; s.still = kb_uStillness;
    s.twFreq = (2.000000 * uSpeed * 0.01); s.drift = kb_uDrift; s.bias = kb_uCenterBias; s.seed = kb_uSeed; s.phase = kb_uPhase;
    s.xRand = kb_uXRand; s.xWave = kb_uXWave; s.yRand = kb_uYRand; s.yWave = kb_uYWave;
    s.randFreq = (1.000000 * uSpeed * 0.01); s.waveFreq = (0.500000 * uSpeed * 0.01);
    s.zRand = kb_uZRand; s.zWave = kb_uZWave; s.zDist = kb_uZDist; s.tRand = kb_uTRand; s.tWave = kb_uTWave;
    s.rAmp = kb_uRAmp; s.gAmp = kb_uGAmp; s.bAmp = kb_uBAmp;
    s.rPhase = kb_uRPhase; s.gPhase = kb_uGPhase; s.bPhase = kb_uBPhase; s.rgbRand = kb_uRgbRand; s.rgbFreq = (2.000000 * uSpeed * 0.01);
    s.blurOn = kb_uMotionBlur; s.blurLen = kb_uBlurLen; s.edgeX = kb_uEdgeX; s.edgeY = kb_uEdgeY;
    if (s.amp < 0.00001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }
    gl_FragColor = kfShakeRender(uTexture, vTex, s, uTime, aspect);
}
