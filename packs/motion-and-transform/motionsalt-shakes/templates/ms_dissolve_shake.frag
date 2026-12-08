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

uniform float uAmount; uniform float uFrequency; uniform float uStyle; uniform float uStillness;
uniform float uTwitchFreq; uniform float uDrift; uniform float uSeed;
uniform float uXRand; uniform float uXWave; uniform float uYRand; uniform float uYWave;
uniform float uRandFreq; uniform float uWaveFreq;
uniform float uZRand; uniform float uZWave; uniform float uZDist; uniform float uTRand; uniform float uTWave;
uniform float uRAmp; uniform float uGAmp; uniform float uBAmp;
uniform float uRPhase; uniform float uGPhase; uniform float uBPhase; uniform float uRgbRand;
uniform float uMotionBlur; uniform float uBlurLen; uniform float uEdgeX; uniform float uEdgeY;
uniform float uTransDir; uniform float uAutoTrans; uniform float uDissolve; uniform float uDissolveEnd;
uniform float uDissolveTime; uniform float uDissolveSpeed;
uniform float uEnvMode; uniform float uStartTime; uniform float uRise; uniform float uRelease;

void main() {
    if (uAmount < 0.0001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }
    float aspect = kfAspect(uTexelSize);
    float span = uRise + uRelease;
    float lt = kfLocalTime(uTime, uStartTime, span, 0.0, uEnvMode);
    float lvl = kfEnvLevel(lt, uRise, 0.0, uRelease, 0.0, uEnvMode);
    KfShake s;
    s.amp = uAmount * lvl; s.freq = uFrequency; s.style = uStyle; s.still = uStillness;
    s.twFreq = uTwitchFreq; s.drift = uDrift; s.bias = 0.0; s.seed = uSeed; s.phase = 0.0;
    s.xRand = uXRand; s.xWave = uXWave; s.yRand = uYRand; s.yWave = uYWave;
    s.randFreq = uRandFreq; s.waveFreq = uWaveFreq;
    s.zRand = uZRand; s.zWave = uZWave; s.zDist = uZDist; s.tRand = uTRand; s.tWave = uTWave;
    s.rAmp = uRAmp; s.gAmp = uGAmp; s.bAmp = uBAmp;
    s.rPhase = uRPhase; s.gPhase = uGPhase; s.bPhase = uBPhase; s.rgbRand = uRgbRand; s.rgbFreq = s.freq;
    s.blurOn = uMotionBlur; s.blurLen = uBlurLen; s.edgeX = uEdgeX; s.edgeY = uEdgeY;

    vec4 c;
    if (s.amp < 0.00001) {
        c = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    } else {
        c = kfShakeRender(uTexture, vTex, s, uTime, aspect);
    }

    // Dissolve to transparent (the original dissolves to a second clip; a single-input effect can only reveal what is below).
    float pct = mix(uDissolve, uDissolveEnd, kfMorph(uTime - uStartTime, uDissolveTime, 0.0));
    if (uAutoTrans > 0.5) {
        pct = 100.0 * kfMorph(uTime - uStartTime, span, 1.0);
    }
    if (uTransDir > 0.5) pct = 100.0 - pct;
    float th = clamp(pct * 0.01, 0.0, 1.0);
    if (th > 0.0001) {
        vec2 p = vec2(vTex.x * aspect, vTex.y) * 18.0 + vec2(7.0, 3.0) * (uTime * uDissolveSpeed * 0.5);
        float n = 0.5 + 0.5 * kfFbm2(p, uSeed * 29.0 + 5.0, 2.0, 0.0);
        float soft = 0.06;
        float x = n * (1.0 - 2.0 * soft) + soft;
        float vis = smoothstep(th - soft, th + soft, x);
        c *= vis;
    }
    gl_FragColor = c;
}
