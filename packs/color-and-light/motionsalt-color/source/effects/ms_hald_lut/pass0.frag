#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform float uMode;
uniform float uStep2;
uniform float uCut;
uniform float uCutWidth;
uniform vec2 uTexelSize;

// Fixed settings (not user controls)
const float HL_LOCATOR = 1.0;   // write the 4 locator pixels so the reader / cutter can find the corner
const float HL_DEBUG = 0.0;     // 1.0 = mark the corner the reader found (green/yellow, red if cut by canvas)
const float HL_CORNER = 0.25;   // corner size = exactly one quarter of the layer

// ---------------------------------------------------------------------------
// HALD LUT Stealing v1.9.2
//
// Hold          : paints a 512x512 identity HALD chart over the layer rectangle.
// Apply, switch off : (on the LUT layer, last in its stack) shrinks the chart into the
//          layer's lower-left corner and writes 4 "locator" pixels at the
//          canvas top-right edge that say exactly where that corner is.
// Apply, "Read From Corner" on : (on the adjustment layer) reads the locator, fetches the LUT from
//          that corner and grades everything except the corner.
//          If no locator is visible it falls back to measuring its own
//          layer rectangle (works when the adjustment layer has the same
//          position and size as the LUT layer).
//
// Everything is done in whole canvas pixels, so the writer and the reader can
// never disagree about where the corner is.
// ---------------------------------------------------------------------------

vec2 hlT() {
    return max(uTexelSize, vec2(0.000001));
}

vec2 hlSize() {
    // kf-lint-ignore: div-guard hlT() is max(uTexelSize, 1e-6) per component
    return floor(1.0 / hlT() + 0.5);
}

// 1.0 if the canvas pixel (integer index) is covered by the layer.
float hlCov(vec2 pixel) {
    // kf-lint-ignore: sample-guard pixel index is an in-canvas pixel centre
    return (texture2D(uTexture, (pixel + 0.5) * hlT()).a > 0.5) ? 1.0 : 0.0;
}

vec2 hlPx(float a, float o, bool horiz) {
    return horiz ? vec2(a, o) : vec2(o, a);
}

// Lowest covered index along one axis, given a covered seed pixel.
float hlFirst(float seedA, float o, bool horiz) {
    if (hlCov(hlPx(0.0, o, horiz)) > 0.5) {
        return 0.0;
    }
    float lo = 0.0;
    float hi = seedA;
    for (int i = 0; i < 13; i++) {
        float mid = floor(0.5 * (lo + hi));
        if (hlCov(hlPx(mid, o, horiz)) > 0.5) {
            hi = mid;
        } else {
            lo = mid;
        }
    }
    return hi;
}

// Highest covered index along one axis, given a covered seed pixel.
float hlLast(float seedA, float o, bool horiz, float maxA) {
    if (hlCov(hlPx(maxA, o, horiz)) > 0.5) {
        return maxA;
    }
    float lo = seedA;
    float hi = maxA;
    for (int i = 0; i < 13; i++) {
        float mid = floor(0.5 * (lo + hi));
        if (hlCov(hlPx(mid, o, horiz)) > 0.5) {
            lo = mid;
        } else {
            hi = mid;
        }
    }
    return lo;
}

// Layer rectangle in whole pixels: (x0, y0, x1, y1), x1/y1 exclusive.
vec4 hlRect(vec2 seed) {
    vec2 sz = hlSize();
    float x0 = hlFirst(seed.x, seed.y, true);
    float x1 = hlLast(seed.x, seed.y, true, sz.x - 1.0) + 1.0;
    float y0 = hlFirst(seed.y, seed.x, false);
    float y1 = hlLast(seed.y, seed.x, false, sz.y - 1.0) + 1.0;
    return vec4(x0, y0, x1, y1);
}

// Corner rectangle in whole pixels: (x, y, width, height).
vec4 hlCornerOf(vec4 r, float side) {
    vec2 span = max(r.zw - r.xy, vec2(1.0));
    vec2 c = min(max(floor(span * HL_CORNER), vec2(8.0)), span);
    float x = (side > 0.5) ? (r.z - c.x) : r.x;
    return vec4(x, r.y, c);
}

// Find any covered pixel anywhere on the canvas (only used by the 4 locator
// pixels, so the cost is irrelevant).
bool hlFindSeed(out vec2 seed) {
    vec2 sz = hlSize();
    seed = vec2(0.0);
    for (int n = 0; n < 256; n++) {
        float gx = mod(float(n), 16.0);
        float gy = floor(float(n) / 16.0);
        vec2 p = floor((vec2(gx, gy) + 0.5) / 16.0 * sz);
        if (hlCov(p) > 0.5) {
            seed = p;
            return true;
        }
    }
    return false;
}

// ---- locator: 4 opaque pixels at the canvas top-right edge (12 bytes) ------

float hlChk(vec4 c) {
    float a = floor(c.x / 256.0);
    float b = mod(c.x, 256.0);
    float d = floor(c.y / 256.0);
    float e = mod(c.y, 256.0);
    float f = floor(c.z / 256.0);
    float g = mod(c.z, 256.0);
    float h = floor(c.w / 256.0);
    float k = mod(c.w, 256.0);
    return mod(a + 3.0 * b + 5.0 * d + 7.0 * e + 11.0 * f + 13.0 * g + 17.0 * h + 19.0 * k + 91.0, 256.0);
}

vec3 hlBeaconBytes(float idx, vec4 c, float flag) {  // flag = clipped + 2*side
    float chk = hlChk(c);
    if (idx < 0.5) {
        return vec3(167.0, 60.0, 94.0 + flag);
    }
    if (idx < 1.5) {
        return vec3(floor(c.x / 256.0), mod(c.x, 256.0), floor(c.y / 256.0));
    }
    if (idx < 2.5) {
        return vec3(mod(c.y, 256.0), floor(c.z / 256.0), mod(c.z, 256.0));
    }
    return vec3(floor(c.w / 256.0), mod(c.w, 256.0), chk);
}

bool hlReadBeacon(out vec4 corner, out float clipped, out float side) {
    vec2 sz = hlSize();
    vec2 t = hlT();
    float yy = (sz.y - 0.5) * t.y;
    // kf-lint-ignore: sample-guard beacon pixels sit inside the canvas by construction
    vec4 p0 = texture2D(uTexture, vec2((sz.x - 3.5) * t.x, yy));
    // kf-lint-ignore: sample-guard beacon pixels sit inside the canvas by construction
    vec4 p1 = texture2D(uTexture, vec2((sz.x - 2.5) * t.x, yy));
    // kf-lint-ignore: sample-guard beacon pixels sit inside the canvas by construction
    vec4 p2 = texture2D(uTexture, vec2((sz.x - 1.5) * t.x, yy));
    // kf-lint-ignore: sample-guard beacon pixels sit inside the canvas by construction
    vec4 p3 = texture2D(uTexture, vec2((sz.x - 0.5) * t.x, yy));
    corner = vec4(0.0);
    clipped = 0.0;
    side = 0.0;
    if (min(min(p0.a, p1.a), min(p2.a, p3.a)) < 0.99) {
        return false;
    }
    vec3 a = floor(p0.rgb * 255.0 + 0.5);
    vec3 b = floor(p1.rgb * 255.0 + 0.5);
    vec3 c = floor(p2.rgb * 255.0 + 0.5);
    vec3 d = floor(p3.rgb * 255.0 + 0.5);
    if (abs(a.x - 167.0) > 0.5 || abs(a.y - 60.0) > 0.5 || abs(a.z - 95.5) > 2.0) {
        return false;
    }
    vec4 cr = vec4(b.x * 256.0 + b.y,
                   b.z * 256.0 + c.x,
                   c.y * 256.0 + c.z,
                   d.x * 256.0 + d.y);
    if (abs(hlChk(cr) - d.z) > 0.5) {
        return false;
    }
    if (cr.z < 8.0 || cr.w < 8.0 || cr.x + cr.z > sz.x || cr.y + cr.w > sz.y) {
        return false;
    }
    corner = cr;
    clipped = mod(a.z - 94.0, 2.0);
    side = floor((a.z - 94.0) / 2.0);
    return true;
}

// ---- HALD chart maths -------------------------------------------------------

vec3 hlIdentity(vec2 localUv) {
    vec2 p = clamp(localUv, 0.0, 0.999999) * 512.0;
    float redIndex = floor(mod(p.x, 64.0));
    float greenIndex = floor(mod(p.y, 64.0));
    float blueIndex = floor(p.x / 64.0) + 8.0 * floor(p.y / 64.0);
    return vec3(redIndex, greenIndex, blueIndex) / 63.0;
}

// Canvas pixel that stores LUT cell q (r,g,b indices 0..63). Every cell of a
// tile is mapped to a pixel owned by that same tile, so a shrunk corner can
// never leak one blue slice into its neighbour.
vec2 hlCellPixel(vec3 q, vec4 corner) {
    vec2 tIdx = vec2(mod(q.z, 8.0), floor(q.z / 8.0));
    vec2 tile = corner.zw / 8.0;
    vec2 pos = (tIdx + (q.xy + 0.5) / 64.0) * tile;
    vec2 first = ceil(tIdx * tile - 0.5);
    vec2 last = ceil((tIdx + 1.0) * tile - 0.5) - 1.0;
    vec2 p = clamp(floor(pos), first, max(last, first));
    p = clamp(p, vec2(0.0), corner.zw - 1.0);
    return corner.xy + p;
}

vec3 hlFetch(vec3 q, vec4 corner) {
    vec2 px = hlCellPixel(q, corner);
    // kf-lint-ignore: sample-guard cell pixel is clamped to the LUT rectangle by hlCellPixel
    return texture2D(uTexture, (px + 0.5) * hlT()).rgb;
}

vec3 hlApplyLut(vec3 color, vec4 corner) {
    vec3 q = clamp(color, 0.0, 1.0) * 63.0;
    vec3 low = floor(q);
    vec3 high = min(low + 1.0, vec3(63.0));
    vec3 f = q - low;
    vec3 c000 = hlFetch(vec3(low.x, low.y, low.z), corner);
    vec3 c100 = hlFetch(vec3(high.x, low.y, low.z), corner);
    vec3 c010 = hlFetch(vec3(low.x, high.y, low.z), corner);
    vec3 c110 = hlFetch(vec3(high.x, high.y, low.z), corner);
    vec3 c001 = hlFetch(vec3(low.x, low.y, high.z), corner);
    vec3 c101 = hlFetch(vec3(high.x, low.y, high.z), corner);
    vec3 c011 = hlFetch(vec3(low.x, high.y, high.z), corner);
    vec3 c111 = hlFetch(vec3(high.x, high.y, high.z), corner);
    vec3 c00 = mix(c000, c100, f.x);
    vec3 c10 = mix(c010, c110, f.x);
    vec3 c01 = mix(c001, c101, f.x);
    vec3 c11 = mix(c011, c111, f.x);
    return mix(mix(c00, c10, f.y), mix(c01, c11, f.y), f.z);
}

float hlClipped(vec4 r) {
    vec2 sz = hlSize();
    return (r.x < 0.5 || r.y < 0.5 || r.z > sz.x - 0.5 || r.w > sz.y - 0.5) ? 1.0 : 0.0;
}

bool hlInRect(vec2 rel, vec2 size) {
    return rel.x >= 0.0 && rel.y >= 0.0 && rel.x < size.x && rel.y < size.y;
}

void main() {
    vec2 t = hlT();
    vec2 sz = hlSize();
    // kf-lint-ignore: div-guard t = hlT() >= 1e-6 per component
    vec2 pix = floor(vTex / t);
    bool inBeaconArea = (pix.y > sz.y - 1.5) && (pix.x > sz.x - 4.5);
    float mySide = (uMode > 1.5) ? 1.0 : 0.0;   // Apply Left = 0, Apply Right = 1

    // ------------------------------- Cut: plain side mask (put this on the GROUP)
    // Apply Left  = erase the left  uCutWidth of the frame
    // Apply Right = erase the right uCutWidth of the frame
    if (uCut > 0.5) {
        vec4 b0 = texture2D(uTexture, vTex);
        bool cutIt = (uMode > 1.5) ? (vTex.x >= 1.0 - uCutWidth) : (vTex.x < uCutWidth);
        gl_FragColor = cutIt ? vec4(0.0) : b0;
        return;
    }

    // ------------------------------------------------------------ Hold
    if (uMode < 0.5) {
        if (hlCov(pix) < 0.5) {
            gl_FragColor = vec4(0.0);
            return;
        }
        vec4 r = hlRect(pix);
        vec2 local = (pix + 0.5 - r.xy) / max(r.zw - r.xy, vec2(1.0));
        gl_FragColor = vec4(hlIdentity(local), 1.0);
        return;
    }

    // ---------------------------------------- Read From Corner: apply the LUT
    if (uStep2 > 0.5) {
        vec4 corner;
        float clipped = 0.0;
        float side = 0.0;
        bool viaLocator = hlReadBeacon(corner, clipped, side);
        vec4 base = texture2D(uTexture, vTex);
        if (viaLocator && inBeaconArea) {
            gl_FragColor = base;      // keep the locator intact for the group cut
            return;
        }
        bool have = viaLocator;
        if (!have && hlCov(pix) > 0.5) {
            vec4 r = hlRect(pix);
            corner = hlCornerOf(r, mySide);
            clipped = hlClipped(r);
            have = true;
        }
        if (!have) {
            gl_FragColor = base;
            return;
        }
        vec2 rel = pix - corner.xy;
        bool inCorner = hlInRect(rel, corner.zw);
        if (HL_DEBUG > 0.5 && inCorner) {
            bool inner = hlInRect(rel - 3.0, corner.zw - 6.0);
            if (!inner) {
                vec3 mark = viaLocator ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.85, 0.0);
                if (clipped > 0.5) {
                    mark = vec3(1.0, 0.0, 0.0);
                }
                gl_FragColor = vec4(mark, 1.0);
                return;
            }
        }
        if (inCorner) {
            gl_FragColor = base;      // the LUT corner itself is left untouched
            return;
        }
        float alpha = base.a;
        vec3 inputColor = base.rgb / max(alpha, 0.0001);
        vec3 mapped = hlApplyLut(inputColor, corner);
        gl_FragColor = vec4(mapped * alpha, alpha);
        return;
    }

    // ------------------------------------------ Store the LUT in the corner
    if (HL_LOCATOR > 0.5 && inBeaconArea) {
        vec2 seed = pix;
        bool ok = hlCov(pix) > 0.5;
        if (!ok) {
            ok = hlFindSeed(seed);
        }
        if (ok) {
            vec4 sr = hlRect(seed);
            vec4 cn = hlCornerOf(sr, mySide);
            float idx = pix.x - (sz.x - 4.0);
            gl_FragColor = vec4(hlBeaconBytes(idx, cn, hlClipped(sr) + 2.0 * mySide) / 255.0, 1.0);
            return;
        }
    }
    if (hlCov(pix) < 0.5) {
        gl_FragColor = vec4(0.0);
        return;
    }
    vec4 rect = hlRect(pix);
    vec4 corner = hlCornerOf(rect, mySide);
    vec2 rel = pix - corner.xy;
    if (!hlInRect(rel, corner.zw)) {
        gl_FragColor = vec4(0.0);
        return;
    }
    vec2 tile = corner.zw / 8.0;
    vec2 rc = rel + 0.5;
    // kf-lint-ignore: div-guard tile = corner.zw / 8.0, zw checked non-empty by hlInRect
    vec2 ti = clamp(floor(rc / tile), 0.0, 7.0);
    // exact ownership test, identical to the reader's first/last maths
    ti = ti - vec2(rc.x < ti.x * tile.x ? 1.0 : 0.0, rc.y < ti.y * tile.y ? 1.0 : 0.0);
    ti = ti + vec2(rc.x >= (ti.x + 1.0) * tile.x ? 1.0 : 0.0, rc.y >= (ti.y + 1.0) * tile.y ? 1.0 : 0.0);
    ti = clamp(ti, 0.0, 7.0);
    // kf-lint-ignore: div-guard tile = corner.zw / 8.0, zw checked non-empty by hlInRect
    vec2 u = clamp((rc - ti * tile) / tile, vec2(0.5 / 64.0), vec2(63.5 / 64.0));
    vec2 srcTile = (rect.zw - rect.xy) / 8.0;
    vec2 s = rect.xy + (ti + u) * srcTile;
    // kf-lint-ignore: sample-guard s lies inside the source LUT rect which is inside the canvas
    gl_FragColor = texture2D(uTexture, (floor(s) + 0.5) * t);
}
