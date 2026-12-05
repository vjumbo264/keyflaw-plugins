// kf shared: coordinate helpers
// Mirror wrap: always returns 0..1 (no black or smeared borders).
vec2 kfMirror(vec2 uv) {
    return 1.0 - abs(mod(uv, 2.0) - 1.0);
}
// Width/height from a texel-size uniform (resolution independent, guarded).
float kfAspect(vec2 texel) {
    return texel.y / max(texel.x, 0.0001);
}
