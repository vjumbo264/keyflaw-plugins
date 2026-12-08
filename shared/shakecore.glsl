// kf shared: Sapphire-style camera shake core (position, zoom, tilt, per-channel split, temporal motion blur).
// Needs shared/shake.glsl (which includes hash/wrap/premul) and shared/envelope.glsl is NOT required here.
// All positions are in "reference pixels": pixels of a frame kfRefWidth() wide (the width the source presets were made for).
float kfRefWidth() {
    return 2048.0; // kf-lint-ignore: res-literal fixed reference width of the source presets, not the real frame size
}

struct KfShake {
    float amp; float freq; float style; float still; float twFreq; float drift; float bias; float seed; float phase;
    float xRand; float xWave; float yRand; float yWave; float randFreq; float waveFreq;
    float zRand; float zWave; float zDist; float tRand; float tWave;
    float rAmp; float gAmp; float bAmp; float rPhase; float gPhase; float bPhase; float rgbRand; float rgbFreq;
    float blurOn; float blurLen; float edgeX; float edgeY;
};

// Single-octave smooth noise at `hz` lattice points per second, -1..1.
float kfWiggle1(float seconds, float hz, float seed) {
    return kfTimeNoise(seconds * max(hz, 0.0), seed);
}

// One random shake component in -1..1. style 0 Normal (continuous), 1 Twitchy (bursts with stillness), 2 Jumpy (stepped).
float kfShakeRand(KfShake s, float tt, float axisSeed) {
    float sd = s.seed * 37.0 + axisSeed;
    float hz = s.freq * s.randFreq;
    float n = 0.0;
    if (s.style < 0.5) {
        n = kfWiggle1(tt, hz, sd);
    } else if (s.style < 1.5) {
        float ev = tt * max(s.twFreq, 0.0001);
        float f = fract(ev);
        float live = max(1.0 - s.still, 0.02);
        float gate = smoothstep(0.0, 0.08, f) * (1.0 - smoothstep(live, live + 0.08, f));
        n = kfWiggle1(tt, hz, sd) * gate;
    } else {
        float step1 = floor(tt * max(hz, 0.0001));
        float h = kfHash21(mod(step1, 2048.0), mod(sd, 127.0));
        float keep = kfHash21(mod(step1, 2048.0), mod(sd + 41.0, 127.0)) < s.still ? 0.0 : 1.0;
        n = (2.0 * h - 1.0) * keep;
    }
    float slow = kfWiggle1(tt, 0.35 * max(s.freq, 0.1) * 0.25 + 0.1, sd + 211.0);
    n = n * (1.0 - 0.5 * s.drift) + slow * s.drift;
    float mag = pow(clamp(abs(n), 0.0, 1.0), 1.0 + 2.0 * clamp(s.bias, 0.0, 1.0));
    return n < 0.0 ? -mag : mag;
}

// x, y in reference pixels, z in reference pixels along the camera axis, tilt in degrees.
vec4 kfShakeAt(KfShake s, float t, float chAmp, float chPhase) {
    float tt = t + s.phase + chPhase;
    float wf = 6.2831853 * tt * s.freq * s.waveFreq;
    float a = s.amp * chAmp;
    float x = a * 0.5 * (s.xRand * kfShakeRand(s, tt, 0.0) + s.xWave * sin(wf));
    float y = a * 0.5 * (s.yRand * kfShakeRand(s, tt, 17.3) + s.yWave * sin(wf));
    float z = a * 0.5 * (s.zRand * kfShakeRand(s, tt, 31.7) + s.zWave * sin(wf));
    float r = a * 0.5 * (s.tRand * kfShakeRand(s, tt, 53.9) + s.tWave * sin(wf));
    return vec4(x, y, z, r);
}

// Output UV -> source UV for one shake state m = (x px, y px, z px, tilt deg).
vec2 kfShakeUv(vec2 uv, vec4 m, float zDist, float aspect) {
    float scale = aspect / max(kfRefWidth(), 1.0);
    vec2 shift = vec2(m.x, m.y) * scale;
    float zoom = clamp(1.0 + m.z / max(max(zDist, 0.1) * kfRefWidth() * 0.5, 1.0), 0.2, 5.0);
    return kfDisplace(uv, vec2(0.5), shift, zoom, radians(m.w), aspect);
}

// Per-axis wrap: mode 0 Transparent outside, 1 Tile, 2 Mirror, 3 Clamp. Returns the 0..1 coordinate to fetch.
float kfWrapAxis(float v, float mode) {
    if (mode < 0.5) return clamp(v, 0.0, 1.0);
    if (mode < 1.5) return fract(v);
    if (mode < 2.5) return 1.0 - abs(mod(v, 2.0) - 1.0);
    return clamp(v, 0.0, 1.0);
}
float kfInsideAxis(float v, float mode) {
    if (mode < 0.5) return step(0.0, v) * step(v, 1.0);
    return 1.0;
}
vec4 kfWrapSample(sampler2D image, vec2 uv, float modeX, float modeY) {
    vec2 w = vec2(kfWrapAxis(uv.x, modeX), kfWrapAxis(uv.y, modeY));
    float inside = kfInsideAxis(uv.x, modeX) * kfInsideAxis(uv.y, modeY);
    return texture2D(image, clamp(w, 0.0, 1.0)) * inside;
}

// Render the shaken image at output UV. Motion blur averages up to 8 taps across the shutter (blurLen/60 s).
// Channels are shifted independently only when amplitudes, phases or randomness differ.
vec4 kfShakeRender(sampler2D image, vec2 uv, KfShake s, float t, float aspect) {
    float split = abs(s.rAmp - s.gAmp) + abs(s.bAmp - s.gAmp) + abs(s.rPhase - s.gPhase)
                + abs(s.bPhase - s.gPhase) + s.rgbRand;
    float shutter = s.blurOn > 0.5 ? max(s.blurLen, 0.0) / 60.0 : 0.0;
    float taps = shutter > 0.0001 ? 8.0 : 1.0;
    vec4 acc = vec4(0.0);
    for (int i = 0; i < 8; i++) {
        if (float(i) >= taps) break;
        float dt = taps > 1.5 ? shutter * ((float(i) + 0.5) / taps - 0.5) : 0.0;
        float ts = t + dt;
        if (split < 0.0001) {
            vec4 m = kfShakeAt(s, ts, s.gAmp, 0.0);
            acc += kfWrapSample(image, kfShakeUv(uv, m, s.zDist, aspect), s.edgeX, s.edgeY);
        } else {
            float jr = s.rgbRand * 0.02 * kfWiggle1(ts, s.rgbFreq, s.seed * 13.0 + 3.0);
            float jb = s.rgbRand * 0.02 * kfWiggle1(ts, s.rgbFreq, s.seed * 13.0 + 7.0);
            vec4 mr = kfShakeAt(s, ts, s.rAmp, s.rPhase + jr);
            vec4 mg = kfShakeAt(s, ts, s.gAmp, s.gPhase);
            vec4 mb = kfShakeAt(s, ts, s.bAmp, s.bPhase + jb);
            vec4 cr = kfWrapSample(image, kfShakeUv(uv, mr, s.zDist, aspect), s.edgeX, s.edgeY);
            vec4 cg = kfWrapSample(image, kfShakeUv(uv, mg, s.zDist, aspect), s.edgeX, s.edgeY);
            vec4 cb = kfWrapSample(image, kfShakeUv(uv, mb, s.zDist, aspect), s.edgeX, s.edgeY);
            acc += kfPremul(vec3(kfUnpremul(cr).r, kfUnpremul(cg).g, kfUnpremul(cb).b), cg.a);
        }
    }
    return acc / max(taps, 1.0);
}
