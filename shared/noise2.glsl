// kf shared: 2D value noise and fractal sums (sine-free, signed -1..1). Needs shared/hash.glsl.
float kfFade(float f, float smoother) {
    float cubic = f * f * (3.0 - 2.0 * f);
    float quintic = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(cubic, quintic, clamp(smoother, 0.0, 1.0));
}

// Smooth lattice noise in -1..1. `seed` selects an independent field (wraps at 127).
float kfNoise2(vec2 p, float seed, float smoother) {
    vec2 i = floor(p);
    vec2 f = p - i;
    float s = mod(seed, 127.0) * 7.31;
    vec2 w = mod(i, 1024.0);
    float a = kfHash12(w + vec2(s, 0.0));
    float b = kfHash12(w + vec2(1.0 + s, 0.0));
    float c = kfHash12(w + vec2(s, 1.0));
    float d = kfHash12(w + vec2(1.0 + s, 1.0));
    float u = kfFade(f.x, smoother);
    float v = kfFade(f.y, smoother);
    return 2.0 * mix(mix(a, b, u), mix(c, d, u), v) - 1.0;
}

// Fractal sum of up to 5 octaves (complexity 1..5, whole number). Result stays within about -1..1.
float kfFbm2(vec2 p, float seed, float complexity, float smoother) {
    float count = clamp(floor(complexity + 0.5), 1.0, 5.0);
    float sum = 0.0;
    float norm = 0.0;
    float amp = 1.0;
    float gain = mix(0.5, 0.38, clamp(smoother, 0.0, 1.0));
    vec2 q = p;
    for (int i = 0; i < 5; i++) {
        if (float(i) >= count) break;
        sum += amp * kfNoise2(q, seed + float(i) * 3.0, smoother);
        norm += amp;
        amp *= gain;
        q = q * 2.0 + vec2(17.0, 9.0);
    }
    return sum / max(norm, 0.0001);
}
