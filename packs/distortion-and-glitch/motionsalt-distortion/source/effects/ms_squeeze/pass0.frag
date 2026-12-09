#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform vec2 uTexelSize;

uniform float uStrength;
uniform float uWrapEdges;

// Squeeze (Alight Motion style), applied relative to the LAYER, not the whole canvas.
// The effect texture is larger than the layer, so the layer bounds are found from its alpha:
// each side is located by scanning in from the texture border along the centre row/column
// (16 coarse taps + 6 bisection steps). If a side is not found, the texture edge is used.
//
// Source point (x,y) in [-1,1]^2 of the layer moves to
//   x' = x * (1 - s * (1 - y^2))     sides pinch in at the middle, corners stay put
//   y' = y * (1 + s * (1 - x^2))     top/bottom arc outward (allowed to pass the layer box)
// s = 0.49 * Strength, calibrated on one Alight Motion render at 0.80.
// Negative Strength gives the opposite shape. Inverse mapping uses 8 Newton steps.

// Wrap Edges: 0 Off (transparent), 1 Repeat, 2 Mirror. Fills lookups that fall outside the texture.
vec2 wrapUV(vec2 uv, float mode) {
    vec2 u = clamp(uv, vec2(-3.0), vec2(4.0));
    if (mode < 1.5) {
        return fract(u);
    }
    return 1.0 - abs(mod(u, 2.0) - 1.0);
}

float sqScan(vec2 o, vec2 dir) {
    float stepLen = 0.5 / 16.0;
    float hi = -1.0;
    float lo = 0.0;
    for (int i = 0; i < 16; i++) {
        float t = (float(i) + 1.0) * stepLen;
        // kf-lint-ignore: sample-guard scan stays within half a frame of an in-frame origin; unchanged shader
        if (texture2D(uTexture, o + dir * t).a > 0.02) {
            hi = t;
            lo = t - stepLen;
            break;
        }
    }
    if (hi < 0.0) {
        return -1.0;
    }
    for (int j = 0; j < 6; j++) {
        float m = 0.5 * (lo + hi);
        // kf-lint-ignore: sample-guard bisection between two scan points of the same ray; unchanged shader
        if (texture2D(uTexture, o + dir * m).a > 0.02) {
            hi = m;
        } else {
            lo = m;
        }
    }
    return hi;
}

void main() {
    float s = clamp(uStrength, -1.5, 1.5) * 0.49;
    if (abs(s) < 0.0002) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }

    float l = sqScan(vec2(0.0, 0.5), vec2(1.0, 0.0));
    float r = sqScan(vec2(1.0, 0.5), vec2(-1.0, 0.0));
    float tp = sqScan(vec2(0.5, 0.0), vec2(0.0, 1.0));
    float bt = sqScan(vec2(0.5, 1.0), vec2(0.0, -1.0));
    float x0 = 0.0;
    float x1 = 1.0;
    float y0 = 0.0;
    float y1 = 1.0;
    if (l >= 0.0 && r >= 0.0) {
        x0 = l;
        x1 = 1.0 - r;
    }
    if (tp >= 0.0 && bt >= 0.0) {
        y0 = tp;
        y1 = 1.0 - bt;
    }
    vec2 c = vec2(0.5 * (x0 + x1), 0.5 * (y0 + y1));
    vec2 h = vec2(max(0.5 * (x1 - x0), 0.002), max(0.5 * (y1 - y0), 0.002));

    vec2 t = (vTex - c) / h;     // target position, layer-normalised
    vec2 p = t;                  // initial guess for the source point
    for (int i = 0; i < 8; i++) {
        float x2 = p.x * p.x;
        float y2 = p.y * p.y;
        vec2 F = vec2(p.x * (1.0 - s * (1.0 - y2)), p.y * (1.0 + s * (1.0 - x2)));
        vec2 res = F - t;
        float a = 1.0 - s * (1.0 - y2);
        float b = 2.0 * s * p.x * p.y;
        float cc = -2.0 * s * p.x * p.y;
        float d = 1.0 + s * (1.0 - x2);
        float det = a * d - b * cc;
        det = (abs(det) < 0.05) ? ((det < 0.0) ? -0.05 : 0.05) : det;
        // kf-lint-ignore: div-guard det is forced to |det| >= 0.05 on the previous line (sign preserved)
        vec2 dp = vec2(d * res.x - b * res.y, -cc * res.x + a * res.y) / det;
        p = clamp(p - dp, vec2(-6.0), vec2(6.0));
    }
    vec2 chk = vec2(p.x * (1.0 - s * (1.0 - p.y * p.y)), p.y * (1.0 + s * (1.0 - p.x * p.x))) - t;
    float inside = (length(chk) < 0.02) ? 1.0 : 0.0;

    vec2 uv = c + p * h;
    if (uWrapEdges > 0.5) {
        uv = clamp(wrapUV(uv, uWrapEdges), 0.0, 1.0);
    } else if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.0);
        return;
    }
    gl_FragColor = texture2D(uTexture, uv) * inside;
}
