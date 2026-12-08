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
const float kb_uStyle = 0.000000;
const float kb_uStillness = 0.700000;
const float kb_uDrift = 0.300000;
const float kb_uSeed = 0.390000;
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
const float kb_uDissolve = 24.000000;
const float kb_uDissolveEnd = 0.000000;
const float kb_uDissolveTime = 0.230000;
const float kb_uDissolveSpeed = 6.500000;
const float kb_uEnvMode = 0.000000;
const float kb_uStartTime = 0.000000;
const float kb_uRise = 0.000000;
const float kb_uRelease = 0.500000;













void main() {
    float aspect = kfAspect(uTexelSize);
    float span = kb_uRise + kb_uRelease;
    float lt = kfLocalTime(uTime, kb_uStartTime, span, 0.0, kb_uEnvMode);
    float lvl = kfEnvLevel(lt, kb_uRise, 0.0, kb_uRelease, 0.0, kb_uEnvMode);
    KfShake s;
    s.amp = (3.500000 * uAmount * 0.01) * lvl; s.freq = (10.000000 * uSpeed * 0.01); s.style = kb_uStyle; s.still = kb_uStillness;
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
        c = kfShakeRender(uTexture, vTex, s, uTime, aspect);
    }

    // Dissolve to transparent (the original dissolves to a second clip; a single-input effect can only reveal what is below).
    float pct = mix(kb_uDissolve, kb_uDissolveEnd, kfMorph(uTime - kb_uStartTime, kb_uDissolveTime, 0.0));
    if (kb_uAutoTrans > 0.5) {
        pct = 100.0 * kfMorph(uTime - kb_uStartTime, span, 1.0);
    }
    if (kb_uTransDir > 0.5) pct = 100.0 - pct;
    float th = clamp(pct * 0.01, 0.0, 1.0);
    if (th > 0.0001) {
        vec2 p = vec2(vTex.x * aspect, vTex.y) * 18.0 + vec2(7.0, 3.0) * (uTime * kb_uDissolveSpeed * 0.5);
        float n = 0.5 + 0.5 * kfFbm2(p, kb_uSeed * 29.0 + 5.0, 2.0, 0.0);
        float soft = 0.06;
        float x = n * (1.0 - 2.0 * soft) + soft;
        float vis = smoothstep(th - soft, th + soft, x);
        c *= vis;
    }
    gl_FragColor = c;
}
