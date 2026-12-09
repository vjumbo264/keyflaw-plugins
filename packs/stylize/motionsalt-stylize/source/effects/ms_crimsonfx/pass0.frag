#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform float uTime;
uniform vec2 uTexelSize;
uniform float uPreset;
uniform float uDripDensity;
uniform float uGravity;
uniform float uDripLength;
uniform float uViscosity;
uniform float uChoke;
uniform float uGloss;
uniform float uCoreR;
uniform float uCoreG;
uniform float uCoreB;
uniform float uRimR;
uniform float uRimG;
uniform float uRimB;
uniform float uLightAngle;
uniform float uLightHeight;
uniform float uDripSpeed;
uniform float uSeed;
uniform float uFlipY;

//@include shared/hash.glsl
//@include shared/premul.glsl
//@include shared/crimsonfx.glsl

// Pass 0 (half size): matte = layer alpha + hanging drips + falling droplets, all closed-form functions of time.
// Lanes: one drip per cell along x, hanging from the first bottom edge found by scanning UP the lane column.

float crAlphaAt(vec2 h, float asp) {
    vec2 uv = crFromH(h, asp);
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    return texture2D(uTexture, clamp(uv, 0.0, 1.0)).a * inside;
}

// Depth (harness px) of (hx, hy) below the first opaque sample above it in column hx; -1 when none within reach.
float crScan(float hx, float hy, float reach, float asp) {
    float prev = 0.0;
    float res = -1.0;
    for (int k = 1; k <= 36; k++) {
        float t = float(k) / 36.0;
        float s = reach * (0.3 * t + 0.7 * t * t);
        if (crAlphaAt(vec2(hx, hy - s), asp) > 0.5) {
            float lo = prev;
            float hi = s;
            for (int j = 0; j < 5; j++) {
                float mid = 0.5 * (lo + hi);
                if (crAlphaAt(vec2(hx, hy - mid), asp) > 0.5) { hi = mid; } else { lo = mid; }
            }
            res = hi;
            break;
        }
        prev = s;
    }
    return res;
}

void main() {
    crLoad();
    float asp = crAspect(uTexelSize);
    vec2 hp = crToH(vTex, asp);
    float srcA = texture2D(uTexture, vTex).a;
    float m = srcA;
    float f = max(uTime, 0.0) * 60.0 * max(uDripSpeed, 0.0);
    float dd = cDens;
    float gv = cGrav;
    float seedS = uSeed * 13.0;
    if (dd > 0.5 && srcA < 0.98) {
        float reach = 14.0 + 340.0 * clamp(cLen, 0.1, 1.0);

        // --- sagging pool bumps on bottom edges (bulge cells of ~8.4 px) ---
        float pcw = 8.4;
        float pc = floor(hp.x / pcw);
        float pxc = (pc + 0.5) * pcw;
        float sag = 1.8 + sin(f * 0.03 * gv + pxc * 0.12 + pc) * 1.4 * dd * 0.01;
        float rr = 1.8 + sag * 0.45;
        float cxp = abs(hp.x - pxc);
        float dil = 0.5 * sag + sqrt(max(rr * rr - cxp * cxp, 0.0));
        if (sag > 0.5 && cxp < rr) {
            m = max(m, crAlphaAt(vec2(hp.x, hp.y - dil), asp));
        }

        // --- hanging drip lane + the droplet it releases ---
        float cw = 544.0 / max(dd * 0.42 + 8.0, 0.0001);
        float cell = floor(hp.x / max(cw, 0.0001));
        float h1 = kfHash21(cell, seedS + 1.0);
        float xc = (cell + 0.35 + 0.3 * h1) * cw;
        float dx = hp.x - xc;
        if (abs(dx) < 8.0) {
            float s = crScan(xc, hp.y, reach, asp);
            if (s >= 0.0) {
                float h2 = kfHash21(cell, seedS + 2.0);
                float h3 = kfHash21(cell, seedS + 3.0);
                float h4 = kfHash21(cell, seedS + 4.0);
                float h5 = kfHash21(cell, seedS + 5.0);
                float h6 = kfHash21(cell, seedS + 6.0);
                float h7 = kfHash21(cell, seedS + 7.0);
                float h8 = kfHash21(cell, seedS + 8.0);
                float h9 = kfHash21(cell, seedS + 9.0);
                float h10 = kfHash21(cell, seedS + 10.0);
                float bw = 2.4 + 2.4 * h2;
                float b0 = 1.6 + 1.4 * h3;
                float bm = 2.6 + 2.0 * h4;
                float brk = max((18.0 + 34.0 * h5) * cLen, 4.0);
                float stretch = (0.14 + 0.22 * h6) * gv;
                float delayF = floor(45.0 * h7);
                float tg = max((brk - 2.0) / max(stretch * 1.15, 0.001), 1.0);
                float rf = max((0.42 * brk - 3.5) / max(0.65 * gv, 0.001), 0.0);
                float Tc = delayF + tg + rf + 1.0;
                float F = mod(f + h8 * Tc, Tc);
                float tauG = F - delayF;
                float bulbBreak = max(b0, min(bm, b0 + 0.025 * gv * tg));
                if (tauG >= 0.0) {
                    float L = 0.0;
                    float R = b0;
                    if (tauG < tg) {
                        L = 2.0 + (brk - 2.0) * (tauG / tg);
                        R = max(b0, min(bm, b0 + 0.025 * gv * tauG));
                    } else {
                        L = 0.42 * brk - 0.65 * gv * (tauG - tg);
                        R = bulbBreak * 0.52;
                    }
                    if (L > 3.5 || tauG < tg) {
                        m = max(m, crIcicle(s, dx, L, bw, R, brk));
                    }
                }
                float tauP = mod(F - delayF - tg, Tc);
                float trail0 = (14.0 + 32.0 * h9) * cLen;
                float maxF = (95.0 + 180.0 * h10) * cLen;
                m = max(m, crDrop(s, dx, tauP, brk, 0.85 * gv, bulbBreak * 0.88, trail0, maxF, gv));
            }
        }

        // --- free micro droplets shed from other bottom edges ---
        float nb = 0.14 * dd + 1.0;
        float cwb = 544.0 / max(nb, 0.0001);
        float cellB = floor(hp.x / max(cwb, 0.0001));
        float g1 = kfHash21(cellB, seedS + 51.0);
        float xcb = (cellB + 0.3 + 0.4 * g1) * cwb;
        float dxb = hp.x - xcb;
        if (abs(dxb) < 6.0) {
            float sb = crScan(xcb, hp.y, reach, asp);
            if (sb >= 0.0) {
                float g2 = kfHash21(cellB, seedS + 52.0);
                float g3 = kfHash21(cellB, seedS + 53.0);
                float g4 = kfHash21(cellB, seedS + 54.0);
                float g5 = kfHash21(cellB, seedS + 55.0);
                float g6 = kfHash21(cellB, seedS + 56.0);
                float Tf = nb / max(0.0008 * dd, 0.0001);
                float tauB = mod(f + g6 * Tf, Tf);
                m = max(m, crDrop(sb, dxb, tauB, 6.0, 0.7 + 0.8 * g2, 1.5 + 1.5 * g3, (14.0 + 32.0 * g4) * cLen, (95.0 + 180.0 * g5) * cLen, gv));
            }
        }
    }
    gl_FragColor = vec4(m, 0.0, 0.0, 1.0);
}
