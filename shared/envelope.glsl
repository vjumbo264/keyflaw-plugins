// kf shared: timing envelope for "hit" style effects (shakes, twitches, ripples).
// Time is seconds since the layer's in-point (uTime). All spans are in seconds.
// Modes: 0 Constant (always on), 1 One Hit (play once from `start`), 2 Looping (repeat every span + gap).

// Seconds since the envelope started. Negative before `start`. Looping wraps with period span + gap.
float kfLocalTime(float t, float start, float span, float gap, float mode) {
    float lt = t - start;
    if (mode > 1.5 && lt >= 0.0) {
        lt = mod(lt, max(span + gap, 0.0001));
    }
    return lt;
}

// Trapezoid level 0..1: rises over `rise`, holds for `hold`, falls over `release`.
// rise 0 = instant hit. shape 0 = linear ramps, 1 = smoothstep ramps. Returns 1 in Constant mode.
float kfEnvLevel(float lt, float rise, float hold, float release, float shape, float mode) {
    if (mode < 0.5) return 1.0;
    if (lt < 0.0) return 0.0;
    float up = 1.0;
    if (rise > 0.0001) {
        up = clamp(lt / max(rise, 0.0001), 0.0, 1.0);
        up = mix(up, up * up * (3.0 - 2.0 * up), clamp(shape, 0.0, 1.0));
    }
    float down = 1.0;
    float after = lt - rise - hold;
    if (after >= 0.0) {
        if (release > 0.0001) {
            down = 1.0 - clamp(after / max(release, 0.0001), 0.0, 1.0);
            down = mix(down, down * down * (3.0 - 2.0 * down), clamp(shape, 0.0, 1.0));
        } else {
            down = 0.0;
        }
    }
    return up * down;
}

// 0..1 progress of a morph (e.g. size 87 -> 299) that starts at local time 0 and lasts `dur` seconds.
float kfMorph(float lt, float dur, float shape) {
    float p = clamp(lt / max(dur, 0.0001), 0.0, 1.0);
    if (dur <= 0.0001) p = lt >= 0.0 ? 1.0 : 0.0;
    return mix(p, p * p * (3.0 - 2.0 * p), clamp(shape, 0.0, 1.0));
}
