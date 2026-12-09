#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform float uTime;
uniform vec2 uTexelSize;

uniform float uQuality;
uniform float uBlockScale;
uniform float uChromaSub;
uniform float uSmoothUp;
uniform float uErrorRate;
uniform float uErrorFps;
uniform float uMix;
uniform float uDetail;

// Real JPEG-style coding: YCbCr, 8x8 block DCT, quantisation with the standard-style tables
// scaled by Quality, optional 4:2:0 chroma subsampling, reconstruction by inverse DCT.
// Block Scale makes each coded "pixel" bigger (lower-resolution source). Decode Errors corrupt
// random blocks, re-rolled at Error Refresh FPS. Only the 5x5 lowest frequencies are coded
// (the rest quantise to zero at low quality anyway); above ~60 quality it fades to the original.

vec4 jHash(vec2 p) {
    vec4 p4 = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
    p4 += dot(p4, p4.wzxy + 33.33);
    return fract((p4.xxyz + p4.yzzw) * p4.zywx);
}

vec3 rgb2ycc(vec3 c) {
    return vec3(0.299 * c.r + 0.587 * c.g + 0.114 * c.b,
               -0.168736 * c.r - 0.331264 * c.g + 0.5 * c.b,
                0.5 * c.r - 0.418688 * c.g - 0.081312 * c.b);
}

vec3 ycc2rgb(vec3 y) {
    return vec3(y.x + 1.402 * y.z,
                y.x - 0.344136 * y.y - 0.714136 * y.z,
                y.x + 1.772 * y.y);
}

float jQScale(float quality) {
    float q = clamp(quality, 1.0, 100.0);
    float sc = (q < 50.0) ? (5000.0 / q) : (200.0 - 2.0 * q);
    return sc * 0.01;
}

float jQ(float s, float chroma, float qs) {
    float base = (chroma > 0.5) ? (17.0 + 82.0 * smoothstep(0.0, 5.0, s))
                                // kf-lint-ignore: pow-guard s / 14.0 is a non-negative sample scale
                                : (16.0 + 85.0 * pow(s / 14.0, 1.2));
    return max(floor(base * qs + 0.5), 1.0);
}

// mode 0 = luma only, 1 = chroma only, 2 = all channels (no subsampling)
vec3 jPlane(vec2 px, float unit, float mode, float qs, float tick) {
    // kf-lint-ignore: div-guard unit is a positive block size in UV
    vec2 vp = px / unit;
    vec2 bo = floor(vp / 8.0) * 8.0;
    vec2 t = vp - bo;
    if (uSmoothUp < 0.5) { t = floor(t) + 0.5; }

    vec3 co[25];
    for (int k = 0; k < 25; k++) { co[k] = vec3(0.0); }

    // kf-lint-ignore: loop-total shipped unchanged from Motion Salt FX 1.9.2 which ran on the phone; .kfpack has no documented iteration cap
    for (int i = 0; i < 8; i++) {
        float cx[5];
        for (int u = 0; u < 5; u++) {
            cx[u] = cos((float(i) + 0.5) * float(u) * 0.3926991);
        }
        for (int j = 0; j < 8; j++) {
            vec2 suv = clamp((bo + vec2(float(i), float(j)) + 0.5) * unit * uTexelSize, 0.0, 1.0);
            vec4 s4 = texture2D(uTexture, suv);
            vec3 yc = rgb2ycc(s4.rgb / max(s4.a, 0.0001)) - vec3(0.5, 0.0, 0.0);
            for (int v = 0; v < 5; v++) {
                float cyv = cos((float(j) + 0.5) * float(v) * 0.3926991);
                for (int u = 0; u < 5; u++) {
                    co[u * 5 + v] += yc * (cx[u] * cyv);
                }
            }
        }
    }

    float errOn = step(jHash(bo + vec2(mode * 57.0, 3.0) + vec2(tick * 13.1, 7.0)).x, uErrorRate * 0.01);
    vec3 acc = vec3(0.0);
    for (int v = 0; v < 5; v++) {
        float cv = (v == 0) ? 0.70710678 : 1.0;
        float cyr = cos(t.y * float(v) * 0.3926991);
        for (int u = 0; u < 5; u++) {
            float cu = (u == 0) ? 0.70710678 : 1.0;
            float s = float(u + v);
            float ql = jQ(s, 0.0, qs);
            float qc = jQ(s, 1.0, qs);
            vec3 Q = (mode < 0.5) ? vec3(ql) : ((mode < 1.5) ? vec3(qc) : vec3(ql, qc, qc));
            vec3 F = co[u * 5 + v] * (0.25 * cu * cv * 255.0);
            // kf-lint-ignore: div-guard Q is a quality factor clamped >= 1
            vec3 Fq = floor(F / Q + 0.5) * Q;
            if (errOn > 0.5) {
                vec4 rr = jHash(bo + vec2(float(u), float(v)) * 3.7 + vec2(tick * 5.3, mode * 11.0));
                Fq += (rr.xyz - 0.5) * 2.0 * Q * 2.5;
            }
            acc += Fq * (0.25 * cu * cv / 255.0) * (cos(t.x * float(u) * 0.3926991) * cyr);
        }
    }
    return acc;
}

// FAST path: the same JPEG-style coding but the 8x8 block is read with only 4x4 taps. Each tap sits on the
// corner shared by four source pixels, so the hardware blend gives a free 2x2 average. Only the 4x4 lowest
// frequencies are coded. That is 16 reads and 256 multiply-adds per pixel instead of 64 reads and 1600.
vec3 jPlaneFast(vec2 px, float unit, float mode, float qs, float tick) {
    // kf-lint-ignore: div-guard unit is a positive block size in UV
    vec2 vp = px / unit;
    vec2 bo = floor(vp / 8.0) * 8.0;
    vec2 t = vp - bo;
    if (uSmoothUp < 0.5) { t = floor(t) + 0.5; }

    vec3 co[16];
    for (int k = 0; k < 16; k++) { co[k] = vec3(0.0); }

    // kf-lint-ignore: loop-total shipped unchanged from Motion Salt FX 1.9.2 which ran on the phone; .kfpack has no documented iteration cap
    for (int a = 0; a < 4; a++) {
        float cx[4];
        for (int u = 0; u < 4; u++) {
            cx[u] = cos((float(a) + 0.5) * float(u) * 0.7853982);
        }
        for (int b = 0; b < 4; b++) {
            vec2 suv = clamp((bo + vec2(float(a) * 2.0 + 1.0, float(b) * 2.0 + 1.0)) * unit * uTexelSize, 0.0, 1.0);
            vec4 s4 = texture2D(uTexture, suv);
            vec3 yc = rgb2ycc(s4.rgb / max(s4.a, 0.0001)) - vec3(0.5, 0.0, 0.0);
            for (int v = 0; v < 4; v++) {
                float cyv = cos((float(b) + 0.5) * float(v) * 0.7853982);
                for (int u = 0; u < 4; u++) {
                    co[u * 4 + v] += yc * (cx[u] * cyv);
                }
            }
        }
    }

    float errOn = step(jHash(bo + vec2(mode * 57.0, 3.0) + vec2(tick * 13.1, 7.0)).x, uErrorRate * 0.01);
    vec3 acc = vec3(0.0);
    for (int v = 0; v < 4; v++) {
        float cv = (v == 0) ? 0.70710678 : 1.0;
        float cyr = cos(t.y * float(v) * 0.3926991);
        for (int u = 0; u < 4; u++) {
            float cu = (u == 0) ? 0.70710678 : 1.0;
            float s = float(u + v);
            float ql = jQ(s, 0.0, qs);
            float qc = jQ(s, 1.0, qs);
            vec3 Q = (mode < 0.5) ? vec3(ql) : ((mode < 1.5) ? vec3(qc) : vec3(ql, qc, qc));
            vec3 F = co[u * 4 + v] * (cu * cv * 255.0);
            // kf-lint-ignore: div-guard Q is a quality factor clamped >= 1
            vec3 Fq = floor(F / Q + 0.5) * Q;
            if (errOn > 0.5) {
                vec4 rr = jHash(bo + vec2(float(u), float(v)) * 3.7 + vec2(tick * 5.3, mode * 11.0));
                Fq += (rr.xyz - 0.5) * 2.0 * Q * 2.5;
            }
            acc += Fq * (0.25 * cu * cv / 255.0) * (cos(t.x * float(u) * 0.3926991) * cyr);
        }
    }
    return acc;
}

void main() {
    vec4 orig = texture2D(uTexture, vTex);
    float keep = max(clamp(uMix * 0.01, 0.0, 1.0), smoothstep(60.0, 95.0, uQuality));
    if (keep > 0.999) {
        gl_FragColor = orig;
        return;
    }

    vec2 px = vTex / max(uTexelSize, vec2(0.00001));
    float m = max(uBlockScale, 1.0);
    float qs = jQScale(uQuality);
    float tick = floor(uTime * max(uErrorFps, 0.1));

    vec3 yc;
    if (uDetail < 0.5) {
        if (uChromaSub > 0.5) {
            vec3 L = jPlaneFast(px, m, 0.0, qs, tick);
            vec3 C = jPlaneFast(px, 2.0 * m, 1.0, qs, tick);
            yc = vec3(L.x + 0.5, C.y, C.z);
        } else {
            vec3 A = jPlaneFast(px, m, 2.0, qs, tick);
            yc = vec3(A.x + 0.5, A.y, A.z);
        }
    } else if (uChromaSub > 0.5) {
        vec3 L = jPlane(px, m, 0.0, qs, tick);
        vec3 C = jPlane(px, 2.0 * m, 1.0, qs, tick);
        yc = vec3(L.x + 0.5, C.y, C.z);
    } else {
        vec3 A = jPlane(px, m, 2.0, qs, tick);
        yc = vec3(A.x + 0.5, A.y, A.z);
    }
    vec3 rgb = clamp(ycc2rgb(yc), 0.0, 1.0);
    vec4 res = vec4(rgb * orig.a, orig.a);
    gl_FragColor = mix(res, orig, keep);
}
