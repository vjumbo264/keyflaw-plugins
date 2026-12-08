// Shared shake building blocks. Include this file once; it brings in the helpers below.
//@include shared/hash.glsl
//@include shared/wrap.glsl
//@include shared/premul.glsl

// Continuous signed value noise. Hash wraps every 2048 ticks, not at a rendered frame boundary.
float kfTimeNoise(float tick, float seed) {
    float left = floor(tick);
    float s = mod(seed, 127.0);
    float a = kfHash12(vec2(mod(left, 2048.0), s));
    float b = kfHash12(vec2(mod(left + 1.0, 2048.0), s));
    float f = fract(tick);
    return 2.0 * mix(a, b, f * f * (3.0 - 2.0 * f)) - 1.0;
}

float kfWiggle(float seconds, float hz, float seed, float detail) {
    float tick = seconds * max(hz, 0.0);
    float base = kfTimeNoise(tick, seed);
    float fine = 0.67 * kfTimeNoise(tick * 2.0, seed + 19.0)
               + 0.33 * kfTimeNoise(tick * 4.0, seed + 37.0);
    return mix(base, fine, clamp(detail, 0.0, 1.0));
}

// Eases in over the first part and out over the last part of a normalized span.
// Width zero disables that side; overlapping sides multiply.
float kfEaseWindow(float progress, float easeIn, float easeOut) {
    float rise = easeIn <= 0.0 ? 1.0 : smoothstep(0.0, max(easeIn, 0.0001), progress);
    float fall = easeOut <= 0.0 ? 1.0 : smoothstep(0.0, max(easeOut, 0.0001), 1.0 - progress);
    return rise * fall;
}

// Rotates in aspect-correct space. Translation uses fractions of the frame's height.
vec2 kfDisplace(vec2 uv, vec2 center, vec2 shift, float zoom, float radians, float aspect) {
    vec2 axis = vec2(max(aspect, 0.0001), 1.0);
    vec2 p = (uv - center) * axis;
    float c = cos(radians);
    float s = sin(radians);
    vec2 q = mat2(c, s, -s, c) * p;
    return center + (q / max(zoom, 0.0001) + shift) / max(axis, vec2(0.0001));
}

// 0 Mirror, 1 Tile, 2 Clamp, 3 Transparent outside source (can be used with expandBounds).
vec4 kfEdgeSample(sampler2D image, vec2 uv, float mode) {
    if (mode < 0.5) return texture2D(image, kfMirror(uv));
    if (mode < 1.5) return texture2D(image, fract(uv));
    vec4 c = texture2D(image, clamp(uv, 0.0, 1.0));
    if (mode < 2.5) return c;
    vec2 covered = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    return c * (covered.x * covered.y);
}

// Preserve green-sample geometry/alpha and recover each shifted channel from its own alpha.
vec4 kfRgbSample(sampler2D image, vec2 uv, vec2 red, vec2 green, vec2 blue, float edge) {
    vec4 r = kfEdgeSample(image, uv + red, edge);
    vec4 g = kfEdgeSample(image, uv + green, edge);
    vec4 b = kfEdgeSample(image, uv + blue, edge);
    return kfPremul(vec3(kfUnpremul(r).r, kfUnpremul(g).g, kfUnpremul(b).b), g.a);
}

// Eight stratified spatial taps on a UV segment; not temporal shutter blur.
// Directional: begin=uv-offset, end=uv+offset. Radial: set an endpoint toward the center.
vec4 kfSegmentBlur(sampler2D image, vec2 begin, vec2 end, float edge, float samples) {
    float count = clamp(floor(samples + 0.5), 1.0, 8.0);
    vec4 acc = vec4(0.0);
    for (int i = 0; i < 8; i++) {
        if (float(i) >= count) break;
        float p = (float(i) + 0.5) / max(count, 1.0);
        acc += kfEdgeSample(image, mix(begin, end, p), edge);
    }
    return acc / max(count, 1.0);
}
