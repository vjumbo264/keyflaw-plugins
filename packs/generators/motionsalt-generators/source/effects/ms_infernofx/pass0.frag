#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vTex;
uniform sampler2D uTexture;
uniform vec2 uTexelSize;
//@include shared/hash.glsl
//@include shared/noise2.glsl
//@include shared/infernofx.glsl

float fireMatte(vec2 p) {
    return texture2D(uTexture, clamp(p, 0.0, 1.0)).a * step(0.0,p.x) * step(p.x,1.0) * step(0.0,p.y) * step(p.y,1.0);
}
float fireNoise(vec2 p) { return 0.5 + 0.5 * kfNoise2(p, uSeed, 0.0); }
float fireFbm(vec2 p) {
    return 0.55 * fireNoise(p) + 0.30 * fireNoise(p * 2.03 + vec2(11.4,-7.2))
           + 0.15 * fireNoise(p * 4.11 + vec2(-5.1,19.7));
}
void main() {
    fireLoad();
    float aspect = max(uTexelSize.y / max(uTexelSize.x, 1e-5), 0.001);
    float flip = uFlipY > 0.5 ? -1.0 : 1.0;
    vec2 p = vec2(vTex.x * aspect, vTex.y * flip) * 290.0;
    vec2 sx = vec2(1.0 / max(aspect, 0.001), flip) / 290.0;
    vec2 warp = vec2(0.0);
    if (fDistort > 0.0) {
        warp = fDistort * 11.6 * (vec2(fireFbm(p * 0.075 + fTime * vec2(2.1,3.6)),
            fireFbm(p * 0.085 + vec2(17.3,0.0) + fTime * vec2(-1.7,4.2))) - 0.5);
    }
    vec2 base = vTex + warp * sx;
    float a = fireMatte(base);
    float grain = fireFbm(p * 0.11 + fTime * vec2(1.4,2.8));
    float core = a * (a < 0.72 ? (0.72 + grain * 0.58) : (0.62 + fCore * 0.38) * (0.82 + grain * 0.28));
    float curl = fireFbm(p * vec2(0.085,0.042) + fTime * vec2(-1.1,-3.4)) - 0.5;
    float billow = fireFbm(p * vec2(0.12,0.035) + vec2(31.7,0.0) + fTime * vec2(1.6,-4.1));
    float rise = mix(24.0, 72.0, fHeight) * mix(0.55, 1.28, billow);
    float taps = floor(clamp(uQuality, 1.0, 5.0) + 0.5) * 3.0 + 5.0;
    float heat = core;
    // Inverse trace along a bent streamline; distance approximates air cooling.
    if (a < 0.97) {
        for (int i = 1; i <= 20; i++) {
            if (float(i) > taps) break;
            float t = float(i) / max(taps, 1.0);
            float d = rise * t * (0.42 + 0.58 * t);
            float x = d * (curl * fTurb * (0.40 + 0.23 * t) - 0.095 * fWind);
            float fuel = fireMatte(base + vec2(x, -d) * sx);
            float cooling = (1.0 - t) * (1.0 - 0.35 * t);
            heat = max(heat, fuel * cooling * (0.61 + 0.30 * billow));
        }
    }
    float spark = 0.0;
    if (fEmbers > 0.02 && a < 0.7) {
        vec2 cell = floor(p / 11.0);
        vec2 seed = cell + vec2(uSeed * 5.7, 17.3);
        float phase = fract(fTime * 0.63 + kfHash12(seed));
        vec2 r = kfHash22(seed + vec2(41.4, 7.1));
        vec2 center = (cell + vec2(0.18 + r.x * 0.55, 0.13 + phase * 0.72)) * 11.0;
        center.x += (r.y - 0.38) * phase * 3.0;
        float prob = kfHash12(seed + vec2(13.0, 59.0));
        float cooldown = (1.0 - phase);
        float d = length(p - center);
        float support = fireMatte(vTex + (center - p - vec2(phase * fWind * 3.0, 8.0 + phase * rise * 1.3)) * sx);
        spark = step(prob, fEmbers) * support * cooldown * smoothstep(0.0, 0.13, phase) * (1.0 - smoothstep(0.4, 1.65, d));
    }
    gl_FragColor = vec4(clamp(heat, 0.0, 1.0), clamp(spark, 0.0, 1.0), 0.0, 1.0);
}
