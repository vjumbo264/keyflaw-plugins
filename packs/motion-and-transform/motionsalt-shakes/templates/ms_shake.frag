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

uniform float uAmount; uniform float uFrequency; uniform float uStyle; uniform float uStillness;
uniform float uTwitchFreq; uniform float uDrift; uniform float uCenterBias; uniform float uSeed; uniform float uPhase;
uniform float uXRand; uniform float uXWave; uniform float uYRand; uniform float uYWave;
uniform float uRandFreq; uniform float uWaveFreq;
uniform float uZRand; uniform float uZWave; uniform float uZDist; uniform float uTRand; uniform float uTWave;
uniform float uRAmp; uniform float uGAmp; uniform float uBAmp;
uniform float uRPhase; uniform float uGPhase; uniform float uBPhase; uniform float uRgbRand; uniform float uRgbFreq;
uniform float uMotionBlur; uniform float uBlurLen; uniform float uEdgeX; uniform float uEdgeY;
uniform float uEnvMode; uniform float uStartTime; uniform float uRise; uniform float uHold;
uniform float uRelease; uniform float uGap;

void main() {
    float aspect = kfAspect(uTexelSize);
    float span = uRise + uHold + uRelease;
    float lt = kfLocalTime(uTime, uStartTime, span, uGap, uEnvMode);
    float lvl = kfEnvLevel(lt, uRise, uHold, uRelease, 0.0, uEnvMode);
    KfShake s;
    s.amp = uAmount * lvl; s.freq = uFrequency; s.style = uStyle; s.still = uStillness;
    s.twFreq = uTwitchFreq; s.drift = uDrift; s.bias = uCenterBias; s.seed = uSeed; s.phase = uPhase;
    s.xRand = uXRand; s.xWave = uXWave; s.yRand = uYRand; s.yWave = uYWave;
    s.randFreq = uRandFreq; s.waveFreq = uWaveFreq;
    s.zRand = uZRand; s.zWave = uZWave; s.zDist = uZDist; s.tRand = uTRand; s.tWave = uTWave;
    s.rAmp = uRAmp; s.gAmp = uGAmp; s.bAmp = uBAmp;
    s.rPhase = uRPhase; s.gPhase = uGPhase; s.bPhase = uBPhase; s.rgbRand = uRgbRand; s.rgbFreq = uRgbFreq;
    s.blurOn = uMotionBlur; s.blurLen = uBlurLen; s.edgeX = uEdgeX; s.edgeY = uEdgeY;
    if (s.amp < 0.00001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }
    gl_FragColor = kfShakeRender(uTexture, vTex, s, uTime, aspect);
}
