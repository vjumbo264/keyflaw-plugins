// kf shared: premultiplied alpha helpers (Keyflaw gives and expects premultiplied colour)
vec3 kfUnpremul(vec4 c) {
    return c.rgb / max(c.a, 0.0001);
}
vec4 kfPremul(vec3 rgb, float a) {
    return vec4(clamp(rgb, 0.0, 1.0) * a, a);
}
