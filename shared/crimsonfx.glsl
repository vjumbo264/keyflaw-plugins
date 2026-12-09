// kf shared (CrimsonFX): parameter resolve (presets baked), harness-unit coordinates, falling-drop maths.
// Needs these uniforms declared BEFORE the include: uPreset uDripDensity uGravity uDripLength uViscosity uChoke
// uGloss uCoreR/G/B uRimR/G/B uLightAngle uLightHeight uFlipY. "Harness units" = pixels of a 380 px tall frame
// (the CrimsonFX Studio simulation height); y points DOWN like the harness. All distances are fractions of frame height.
float cDens;
float cGrav;
float cLen;
float cVisc;
float cChoke;
float cGloss;
vec3 cCore;
vec3 cRim;

void crLoad() {
    cDens = uDripDensity; cGrav = uGravity; cLen = uDripLength * 0.01; cVisc = uViscosity; cChoke = uChoke; cGloss = uGloss;
    cCore = vec3(uCoreR, uCoreG, uCoreB); cRim = vec3(uRimR, uRimG, uRimB);
    if (uPreset > 0.5) {
        if (uPreset < 1.5) {          // AE Original (CC Glass)
            cDens = 60.0; cGrav = 1.0; cLen = 0.72; cVisc = 2.6; cChoke = 11.0; cGloss = 1.65;
            cCore = vec3(56.0, 0.0, 0.0) / 255.0; cRim = vec3(214.0, 10.0, 10.0) / 255.0;
        } else if (uPreset < 2.5) {   // Fresh Arterial
            cDens = 75.0; cGrav = 1.4; cLen = 0.85; cVisc = 3.0; cChoke = 10.5; cGloss = 2.1;
            cCore = vec3(82.0, 0.0, 0.0) / 255.0; cRim = vec3(240.0, 30.0, 44.0) / 255.0;
        } else if (uPreset < 3.5) {   // Heavy Melt
            cDens = 90.0; cGrav = 1.8; cLen = 1.0; cVisc = 4.5; cChoke = 9.5; cGloss = 1.5;
            cCore = vec3(51.0, 0.0, 0.0) / 255.0; cRim = vec3(184.0, 4.0, 4.0) / 255.0;
        } else {                      // Dark Coagulated
            cDens = 40.0; cGrav = 0.6; cLen = 0.5; cVisc = 3.2; cChoke = 10.5; cGloss = 1.25;
            cCore = vec3(28.0, 0.0, 2.0) / 255.0; cRim = vec3(120.0, 0.0, 0.0) / 255.0;
        }
    }
}

float crAspect(vec2 texel) {
    return texel.y / max(texel.x, 0.0001);
}
// texture uv -> harness units (y down)
vec2 crToH(vec2 uv, float asp) {
    float yd = (uFlipY > 0.5) ? uv.y : 1.0 - uv.y;
    return vec2(uv.x * asp, yd) * 380.0;
}
// harness units -> texture uv
vec2 crFromH(vec2 h, float asp) {
    vec2 n = h / 380.0;
    float y = (uFlipY > 0.5) ? n.y : 1.0 - n.y;
    return vec2(n.x / max(asp, 0.0001), y);
}

// Distance fallen after n frames: speed v0 + 0.055*g per frame, capped at 5.2*g (harness FallingDroplet).
float crFallDist(float n, float v0, float g) {
    float cap = 5.2 * g;
    float kc = max((cap - v0) / max(0.055 * g, 0.0001), 0.0);
    float m = min(n, kc);
    return v0 * m + 0.0275 * g * m * m + cap * max(n - kc, 0.0);
}
// Inverse of crFallDist: frames needed to fall distance D.
float crFallTime(float D, float v0, float g) {
    float cap = 5.2 * g;
    float kc = max((cap - v0) / max(0.055 * g, 0.0001), 0.0);
    float Dk = v0 * kc + 0.0275 * g * kc * kc;
    float a = 0.0275 * g;
    if (D <= Dk) {
        return (-v0 + sqrt(max(v0 * v0 + 4.0 * a * D, 0.0))) / max(2.0 * a, 0.0001);
    }
    return kc + (D - Dk) / max(cap, 0.0001);
}
// Falling teardrop with a thin tapered trail. s = depth below the edge, dx = lateral offset, tau = frames since release.
float crDrop(float s, float dx, float tau, float startS, float v0, float r0, float trail0, float maxFall, float g) {
    if (tau < 0.0) { return 0.0; }
    float yd = startS + crFallDist(tau, v0, g);
    float shrink = max(tau - crFallTime(maxFall, v0, g), 0.0);
    float r = r0 * pow(0.93, shrink);
    float tr = trail0 * pow(0.90, shrink);
    if (r < 0.5) { return 0.0; }
    float top = max(startS, yd - tr);
    vec2 e = vec2(dx / max(0.78 * r, 0.0001), (s - yd) / max(1.38 * r, 0.0001));
    float cov = clamp(0.5 - (length(e) - 1.0) * 0.78 * r, 0.0, 1.0);
    if (yd - top > 3.0) {
        float hw = 0.65 * r * clamp((s - top) / max(yd - top, 0.001), 0.0, 1.0);
        float sdT = max(abs(dx) - hw, max(top - s, s - yd));
        cov = max(cov, clamp(0.5 - sdT, 0.0, 1.0));
    }
    return cov;
}
// Hanging viscous drip: capillary neck (cubic width profile) down to a swollen bulb.
float crIcicle(float s, float dx, float L, float bw, float R, float brk) {
    float stretch = min(1.0, L / max(brk, 1.0));
    float neck = max(0.75, R * (0.85 - stretch * 0.52));
    float tipR = R * 0.85;
    float sd = 0.0;
    if (s <= L) {
        float u = clamp(s / max(L, 0.5), 0.0, 1.0);
        float iu = 1.0 - u;
        float w = iu * iu * iu * 1.45 * bw + 3.0 * iu * iu * u * 0.45 * bw + 3.0 * iu * u * u * neck + u * u * u * tipR;
        sd = abs(dx) - w;
    } else {
        sd = length(vec2(dx, s - L)) - tipR;
    }
    return clamp(0.5 - sd, 0.0, 1.0);
}
