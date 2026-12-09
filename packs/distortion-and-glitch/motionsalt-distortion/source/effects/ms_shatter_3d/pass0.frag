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
uniform float uPattern;
uniform float uRepetitions;
uniform float uExtrusion;
uniform float uSeed;
uniform float uForceX;
uniform float uForceY;
uniform float uForceRadius;
uniform float uForceStrength;
uniform float uForceDepth;
uniform float uRotation;
uniform float uGravity;
uniform float uViscosity;
uniform float uRandomness;
uniform float uAutoPlay;
uniform float uPlaySpeed;
uniform float uStartTime;
uniform float uFrame;
uniform float uSideColorR;
uniform float uSideColorG;
uniform float uSideColorB;
uniform float uSideSource;
uniform float uShading;
uniform float uQuality;

//@include shared/hash.glsl
//@include shared/wrap.glsl

// Shatter (port of AE Shatter Studio). Everything is a closed form of the frame number, so there is no
// stored state. World units follow the harness: the layer is a plane 6.4 units wide (height 6.4/aspect),
// camera on the +z axis at 7.6 units, 60 frames per second. The front face of every piece sits on the
// layer plane (z = 0) so the intact layer equals the source exactly.

float gWd; float gHd; float gFrame; float gMaxR; float gWaveSpeed; float gDrag; float gGrav;
float gRand; float gStrength; float gDepthF; float gRot; float gExt; float gCols; float gRows;
float gPat; float gSeed; float gShade; float gCellW; float gCellH; float gHexR; float gHexDx;
float gHexDy; float gHexC; float gHexRows; float gJit;
vec2 gO;
const float SH_CAM = 7.6;

float shRnd(vec2 id, float k) {
    return kfHash12(id + vec2(k * 13.7 + gSeed * 17.0, k * 7.3 + gPat * 5.0));
}
float shCross(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }

// Per-piece motion at gFrame (geometric-series integral of drag + gravity, as in the harness).
bool shMotion(vec2 home, vec3 rr, float mass, out vec3 disp, out float rotScale) {
    disp = vec3(0.0);
    rotScale = 0.0;
    vec2 dxy = home - gO;
    float dist = length(dxy);
    if (dist > gMaxR) return false;
    float impact = (dist <= 0.05) ? 0.0 : (dist - 0.05) / max(gWaveSpeed, 0.0001);
    if (gFrame < impact) return false;
    float el = gFrame - impact;
    float fall = max(0.15, 1.0 - dist / max(gMaxR, 0.1));
    vec2 uu = dxy / max(dist, 0.08);
    float spd = gStrength * 0.055 * fall * (1.0 + rr.x * gRand);
    float vx = uu.x * spd + rr.y * 0.025 * gRand;
    float vy = uu.y * spd + 0.015 * fall + rr.z * 0.025 * gRand;
    float vz = gDepthF * 0.065 * fall + rr.x * 0.045 * gRand;
    float ga = gGrav * mass;
    float om = 1.0 - gDrag;
    if (om < 0.0001) {
        disp = vec3(vx * el, vy * el - 0.5 * ga * el * (el + 1.0), vz * el);
    } else {
        float gs = (1.0 - pow(max(gDrag, 0.0001), el)) / max(om, 0.0001);
        float tv = -ga / max(om, 0.0001);
        disp = vec3(vx * gs, (vy - tv) * gs + tv * el, vz * gs);
    }
    rotScale = gRot * 0.045 * (0.5 + fall) * el;
    return true;
}

// Which tile area lands on screen point P: fixed-point estimate with the random-free motion.
vec2 shEstimate(vec2 P) {
    vec2 H = P;
    for (int i = 0; i < 3; i++) {
        vec3 d; float rs;
        if (!shMotion(H, vec3(0.0), 1.0, d, rs)) d = vec3(0.0);
        float sc = max(SH_CAM - (d.z - gExt * 0.5), 0.5) / SH_CAM;
        H = P * sc - d.xy;
    }
    return H;
}

// Jigsaw tab/blank sign for an edge: +1 blank (into this piece), -1 tab (out of it).
float shTab(float r, float c, float orient) {
    return (kfHash12(vec2(r * 3.0 + orient * 101.0, c * 5.0 + gSeed * 7.0)) > 0.5) ? 1.0 : -1.0;
}
// bulb: s = offset along the edge / edge length, hh = distance in the bulge direction / edge length
bool shBulb(float s, float hh) {
    if (hh < 0.0) return false;
    if (abs(s) < 0.09 && hh < 0.12) return true;
    return length(vec2(s, hh - 0.12)) < 0.135;
}
bool shPuzzleIn(float r, float c, vec2 p) {
    float hx = gCellW * 0.5;
    float hy = gCellH * 0.5;
    bool res = (abs(p.x) <= hx && abs(p.y) <= hy);
    float sg;
    // bottom
    sg = (r < 0.5) ? 0.0 : shTab(r, c, 0.0);
    if (sg > 0.5) { if (shBulb(p.x / max(gCellW, 0.0001), (p.y + hy) / max(gCellW, 0.0001))) res = false; }
    else if (sg < -0.5) { if (shBulb(p.x / max(gCellW, 0.0001), -(p.y + hy) / max(gCellW, 0.0001))) res = true; }
    // right
    sg = (c > gCols - 1.5) ? 0.0 : shTab(r, c + 1.0, 1.0);
    if (sg > 0.5) { if (shBulb(p.y / max(gCellH, 0.0001), (hx - p.x) / max(gCellH, 0.0001))) res = false; }
    else if (sg < -0.5) { if (shBulb(p.y / max(gCellH, 0.0001), -(hx - p.x) / max(gCellH, 0.0001))) res = true; }
    // top
    sg = (r > gRows - 1.5) ? 0.0 : -shTab(r + 1.0, c, 0.0);
    if (sg > 0.5) { if (shBulb(p.x / max(gCellW, 0.0001), (hy - p.y) / max(gCellW, 0.0001))) res = false; }
    else if (sg < -0.5) { if (shBulb(p.x / max(gCellW, 0.0001), -(hy - p.y) / max(gCellW, 0.0001))) res = true; }
    // left
    sg = (c < 0.5) ? 0.0 : -shTab(r, c, 1.0);
    if (sg > 0.5) { if (shBulb(p.y / max(gCellH, 0.0001), (p.x + hx) / max(gCellH, 0.0001))) res = false; }
    else if (sg < -0.5) { if (shBulb(p.y / max(gCellH, 0.0001), -(p.x + hx) / max(gCellH, 0.0001))) res = true; }
    return res;
}

vec2 shVert(float r, float c) {
    vec2 v = vec2(-gWd * 0.5 + c * gCellW, -gHd * 0.5 + r * gCellH);
    if (c > 0.5 && c < gCols - 0.5) v.x += (kfHash12(vec2(r + gSeed * 3.0, c + 40.0)) - 0.5) * gCellW * gJit * 2.0;
    if (r > 0.5 && r < gRows - 0.5) v.y += (kfHash12(vec2(r + gSeed * 3.0 + 70.0, c + 90.0)) - 0.5) * gCellH * gJit * 2.0;
    return v;
}

// Piece geometry. Returns false when the index does not exist.
// ctr = home centre, bound = radius containing the piece, v0..v2 triangle corners (relative to ctr).
bool shGeom(float a, float b, float tri, out vec2 ctr, out float bound, out vec2 v0, out vec2 v1, out vec2 v2) {
    ctr = vec2(0.0); bound = 0.0; v0 = vec2(0.0); v1 = vec2(0.0); v2 = vec2(0.0);
    if (gPat < 0.5) {                                   // jigsaw
        if (a < -0.5 || b < -0.5 || a > gCols - 0.5 || b > gRows - 0.5) return false;
        ctr = vec2(-gWd * 0.5 + (a + 0.5) * gCellW, -gHd * 0.5 + (b + 0.5) * gCellH);
        bound = 0.5 * length(vec2(gCellW, gCellH)) + 0.27 * max(gCellW, gCellH);
        return true;
    } else if (gPat < 1.5 || gPat > 3.5) {              // glass / triangles
        if (a < -0.5 || b < -0.5 || a > gCols - 0.5 || b > gRows - 0.5) return false;
        vec2 p00 = shVert(b, a);
        vec2 p10 = shVert(b, a + 1.0);
        vec2 p11 = shVert(b + 1.0, a + 1.0);
        vec2 p01 = shVert(b + 1.0, a);
        bool diag = kfHash12(vec2(b + gSeed * 3.0 + 11.0, a + 23.0)) > 0.5;
        vec2 t0; vec2 t1; vec2 t2;
        if (tri < 0.5) {
            t0 = p00; t1 = diag ? p10 : p10; t2 = diag ? p11 : p01;
            if (!diag) { t0 = p00; t1 = p10; t2 = p01; }
        } else {
            if (diag) { t0 = p00; t1 = p11; t2 = p01; } else { t0 = p10; t1 = p11; t2 = p01; }
        }
        ctr = (t0 + t1 + t2) / 3.0;
        v0 = t0 - ctr; v1 = t1 - ctr; v2 = t2 - ctr;
        bound = max(length(v0), max(length(v1), length(v2)));
        return true;
    } else if (gPat < 2.5) {                            // bricks
        if (a < -1.5 || a > gCols + 0.5 || b < -0.5 || b > gRows - 0.5) return false;
        float shift = (mod(b, 2.0) > 0.5) ? gCellW * 0.5 : 0.0;
        float x0 = max(-gWd * 0.5, -gWd * 0.5 + a * gCellW + shift);
        float x1 = min(gWd * 0.5, -gWd * 0.5 + (a + 1.0) * gCellW + shift);
        if (x1 - x0 < gCellW * 0.15) return false;
        ctr = vec2((x0 + x1) * 0.5, -gHd * 0.5 + (b + 0.5) * gCellH);
        v0 = vec2((x1 - x0) * 0.5 - 0.004, gCellH * 0.5 - 0.004);
        bound = length(v0);
        return true;
    }
    // hexagons
    if (a < -0.5 || b < -0.5 || a > gHexC - 0.5 || b > gHexRows - 0.5) return false;
    ctr = vec2(-gWd * 0.5 + a * gHexDx, -gHd * 0.5 + b * gHexDy + ((mod(a, 2.0) > 0.5) ? gHexDy * 0.5 : 0.0));
    bound = gHexR;
    return true;
}

bool shInside(float a, float b, vec2 p, vec2 v0, vec2 v1, vec2 v2) {
    if (gPat < 0.5) return shPuzzleIn(b, a, p);
    if (gPat < 1.5 || gPat > 3.5) {
        float s0 = shCross(v1 - v0, p - v0);
        float s1 = shCross(v2 - v1, p - v1);
        float s2 = shCross(v0 - v2, p - v2);
        return (s0 >= 0.0 && s1 >= 0.0 && s2 >= 0.0) || (s0 <= 0.0 && s1 <= 0.0 && s2 <= 0.0);
    }
    if (gPat < 2.5) return abs(p.x) <= v0.x && abs(p.y) <= v0.y;
    float R = gHexR * 0.98;
    float ax = abs(p.x);
    float ay = abs(p.y);
    return ay <= 0.8660254 * R && 0.8660254 * ax + 0.5 * ay <= 0.8660254 * R;
}

// lighting of the harness' 3-point rig; ratio to the flat state keeps the intact layer unchanged
vec3 shLit(vec3 n) {
    float k = max(dot(n, vec3(0.3714, 0.5571, 0.7428)), 0.0);
    float rm = max(dot(n, vec3(-0.6623, -0.5298, 0.5298)), 0.0);
    float bk = max(dot(n, vec3(0.0, 0.4472, -0.8944)), 0.0);
    return vec3(0.62) + 0.95 * k + 0.65 * rm * vec3(0.753, 0.518, 0.988) + 0.45 * bk * vec3(0.2196, 0.7412, 0.9725);
}

vec4 shTex(vec2 world) {
    vec2 uv = world / max(vec2(gWd, gHd), vec2(0.0001)) + 0.5;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    return texture2D(uTexture, clamp(uv, 0.0, 1.0)) * inside;
}

void shTry(float a, float b, float tri, vec2 P, inout float bestT, inout vec4 bestC) {
    vec2 ctr; float bound; vec2 v0; vec2 v1; vec2 v2;
    if (!shGeom(a, b, tri, ctr, bound, v0, v1, v2)) return;
    vec2 id = vec2(a + 50.0 * tri, b);
    vec3 rr = vec3(shRnd(id, 1.0), shRnd(id, 2.0), shRnd(id, 3.0)) - 0.5;
    float mass = 0.75 + shRnd(id, 4.0) * 0.5;
    vec3 disp; float rs;
    bool mv = shMotion(ctr, rr, mass, disp, rs);
    float h = gExt * 0.5;
    vec3 c3 = vec3(ctr + disp.xy, disp.z - h);
    if (c3.z > SH_CAM - 0.4) return;
    float zr = SH_CAM / max(SH_CAM - c3.z - bound, 0.5);
    if (length(P - c3.xy * SH_CAM / max(SH_CAM - c3.z, 0.2)) > (bound + h) * zr) return;

    mat3 R = mat3(1.0);
    if (mv) {
        vec3 ang = (vec3(shRnd(id, 5.0), shRnd(id, 6.0), shRnd(id, 7.0)) - 0.5) * rs * 2.0;
        float ca = cos(ang.x); float sa = sin(ang.x);
        float cb = cos(ang.y); float sb = sin(ang.y);
        float cc = cos(ang.z); float sc = sin(ang.z);
        mat3 Rx = mat3(1.0, 0.0, 0.0, 0.0, ca, sa, 0.0, -sa, ca);
        mat3 Ry = mat3(cb, 0.0, -sb, 0.0, 1.0, 0.0, sb, 0.0, cb);
        mat3 Rz = mat3(cc, sc, 0.0, -sc, cc, 0.0, 0.0, 0.0, 1.0);
        R = Rx * Ry * Rz;
    }
    vec3 n = R * vec3(0.0, 0.0, 1.0);
    vec3 C = vec3(0.0, 0.0, SH_CAM);
    vec3 dir = vec3(P, -SH_CAM);
    float den = dot(n, dir);
    if (abs(den) < 0.00002) return;
    float sg = (dot(n, C - c3) >= 0.0) ? 1.0 : -1.0;

    // front cap, then mid / back plane (side wall)
    // kf-lint-ignore: div-guard den is range-checked (abs(den) >= 0.00002) above
    float t = dot(n, c3 + n * (sg * h) - C) / den;
    if (t <= 0.0 || t >= bestT) { 
        // a nearer hit already exists only if t >= bestT; mid/back are farther, skip entirely
        return;
    }
    vec3 L = (C + dir * t - c3) * R;
    float hit = 0.0;
    vec4 tx = vec4(0.0);
    if (shInside(a, b, L.xy, v0, v1, v2)) {
        tx = shTex(L.xy + ctr);
        if (tx.a > 0.08) hit = 1.0;
    }
    if (hit < 0.5) {
        // kf-lint-ignore: div-guard den is range-checked above
        float tm = dot(n, c3 - C) / den;
        if (tm > 0.0 && tm < bestT) {
            vec3 Lm = (C + dir * tm - c3) * R;
            if (shInside(a, b, Lm.xy, v0, v1, v2)) {
                tx = shTex(Lm.xy + ctr);
                if (tx.a > 0.08) { hit = 2.0; t = tm; }
            }
        }
    }
    if (hit < 0.5) {
        // kf-lint-ignore: div-guard den is range-checked above
        float tb = dot(n, c3 - n * (sg * h) - C) / den;
        if (tb > 0.0 && tb < bestT) {
            vec3 Lb = (C + dir * tb - c3) * R;
            if (shInside(a, b, Lb.xy, v0, v1, v2)) {
                tx = shTex(Lb.xy + ctr);
                if (tx.a > 0.08) { hit = 2.0; t = tb; }
            }
        }
    }
    if (hit < 0.5) return;
    vec3 flat0 = shLit(vec3(0.0, 0.0, 1.0));
    vec3 ratio = mix(vec3(1.0), shLit(n * sg) / max(flat0, vec3(0.0001)), gShade);
    ratio = clamp(ratio, 0.0, 1.8);
    if (hit < 1.5) {
        vec3 rgb = tx.rgb / max(tx.a, 0.0001);
        bestC = vec4(clamp(rgb * ratio, 0.0, 1.0) * tx.a, tx.a);
    } else {
        vec3 sideCol = vec3(uSideColorR, uSideColorG, uSideColorB);
        if (uSideSource > 0.5) sideCol = clamp(tx.rgb / max(tx.a, 0.0001) * 0.62, 0.0, 1.0);
        bestC = vec4(clamp(sideCol * clamp(ratio, 0.5, 1.4), 0.0, 1.0), 1.0);
    }
    bestT = t;
}

void main() {
    float asp = max(kfAspect(uTexelSize), 0.0001);
    gWd = 6.4; gHd = 6.4 / asp;
    gSeed = uSeed;
    float pat = uPattern; float cols = uRepetitions; float ext = uExtrusion; float rad = uForceRadius;
    float str = uForceStrength; float dep = uForceDepth; float rot = uRotation; float grav = uGravity;
    float vis = uViscosity; float rnd = uRandomness;
    if (uPreset > 0.5) {
        if (uPreset < 1.5)      { pat = 0.0; cols = 9.0;  ext = 0.35; rad = 68.0; str = 1.35; dep = 0.45; rot = 1.2; grav = 0.85; vis = 0.18; rnd = 35.0; }
        else if (uPreset < 2.5) { pat = 1.0; cols = 12.0; ext = 0.14; rad = 95.0; str = 2.35; dep = 0.85; rot = 2.2; grav = 1.15; vis = 0.08; rnd = 55.0; }
        else if (uPreset < 3.5) { pat = 2.0; cols = 8.0;  ext = 0.58; rad = 62.0; str = 1.10; dep = 0.35; rot = 0.7; grav = 1.45; vis = 0.12; rnd = 25.0; }
        else if (uPreset < 4.5) { pat = 0.0; cols = 10.0; ext = 0.42; rad = 85.0; str = 0.75; dep = 0.55; rot = 0.8; grav = 0.0;  vis = 0.48; rnd = 45.0; }
        else                    { pat = 3.0; cols = 11.0; ext = 0.32; rad = 80.0; str = 1.50; dep = 0.65; rot = 1.5; grav = 0.40; vis = 0.22; rnd = 30.0; }
    }
    gPat = floor(pat + 0.5);
    gCols = floor(cols + 0.5);
    gRows = max(3.0, floor(gCols / asp + 0.5));
    gCellW = gWd / max(gCols, 1.0);
    gCellH = gHd / max(gRows, 1.0);
    gExt = ext;
    gJit = (gPat < 1.5) ? 0.38 : 0.05;
    gHexR = gCellW * 0.62;
    gHexDx = max(gHexR * 1.5, 0.0001);
    gHexDy = max(gHexR * 1.7320508, 0.0001);
    gHexC = ceil(gWd / max(gHexDx, 0.0001)) + 1.0;
    gHexRows = ceil(gHd / max(gHexDy, 0.0001)) + 1.0;
    gMaxR = rad * 0.01 * (6.4 * 0.65);
    gStrength = str;
    gWaveSpeed = 0.14 * max(0.4, str);
    gDrag = max(0.85, 1.0 - vis * 0.045);
    gGrav = grav * 0.0028;
    gRand = clamp(rnd * 0.01, 0.0, 1.0);
    gDepthF = dep;
    gRot = rot;
    gShade = clamp(uShading * 0.01, 0.0, 1.0);
    gO = vec2((uForceX - 0.5) * gWd, (uForceY - 0.5) * gHd);
    gFrame = (uAutoPlay > 0.5) ? max(uTime - uStartTime, 0.0) * 60.0 * uPlaySpeed : uFrame;

    // intact layer (before the blast): the source, untouched
    float inside0 = step(0.0, vTex.x) * step(vTex.x, 1.0) * step(0.0, vTex.y) * step(vTex.y, 1.0);
    if (gFrame <= 0.0001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0)) * inside0;
        return;
    }

    vec2 P = (vTex - 0.5) * vec2(gWd, gHd);
    vec2 H = shEstimate(P);
    float a0; float b0;
    if (gPat > 2.5 && gPat < 3.5) {
        a0 = floor((H.x + gWd * 0.5) / max(gHexDx, 0.0001) + 0.5);
        b0 = floor((H.y + gHd * 0.5 - ((mod(a0, 2.0) > 0.5) ? gHexDy * 0.5 : 0.0)) / max(gHexDy, 0.0001) + 0.5);
    } else {
        b0 = floor((H.y + gHd * 0.5) / max(gCellH, 0.0001));
        float shift = (gPat > 1.5 && gPat < 2.5 && mod(b0, 2.0) > 0.5) ? gCellW * 0.5 : 0.0;
        a0 = floor((H.x + gWd * 0.5 - shift) / max(gCellW, 0.0001));
    }
    float kWin = (uQuality > 0.5) ? 2.0 : 1.0;
    float twoTri = (gPat < 1.5 || gPat > 3.5) ? 1.0 : 0.0;
    float bestT = 1.0e9;
    vec4 bestC = vec4(0.0);
    for (int i = 0; i < 25; i++) {
        float fi = float(i);
        float ix = mod(fi, 5.0) - 2.0;
        float iy = floor(fi / 5.0) - 2.0;
        if (abs(ix) > kWin || abs(iy) > kWin) continue;
        shTry(a0 + ix, b0 + iy, 0.0, P, bestT, bestC);
        if (twoTri > 0.5) shTry(a0 + ix, b0 + iy, 1.0, P, bestT, bestC);
    }
    gl_FragColor = bestC;
}
