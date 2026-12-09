#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform vec2 uTexelSize;

uniform float uFov;
uniform float uReverseLens;
uniform float uFovOrientation;
uniform float uViewCenterX;
uniform float uViewCenterY;
uniform float uOptimalPixels;
uniform float uResize;
uniform float uWrapEdges;

// Max half-angle (about 89 degrees) so tan() never reaches infinity.
const float OC_HMAX = 1.553;

// Wrap Edges: 0 Off (transparent), 1 Repeat, 2 Mirror. Fills lookups that fall outside the texture.
vec2 wrapUV(vec2 uv, float mode) {
    vec2 u = clamp(uv, vec2(-3.0), vec2(4.0));
    if (mode < 1.5) {
        return fract(u);
    }
    return 1.0 - abs(mod(u, 2.0) - 1.0);
}

vec4 ocFetch(vec2 uv) {
    if (uWrapEdges > 0.5) {
        return texture2D(uTexture, clamp(wrapUV(uv, uWrapEdges), 0.0, 1.0));
    }
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        return vec4(0.0);
    }
    return texture2D(uTexture, clamp(uv, 0.0, 1.0));
}

// Inverse texture mapping: output pixel (offset by offPx pixels) -> source pixel.
// Centre scale is always 1 (centre never moves); only the edges move.
// f = S / tan(h) is the focal length in pixels, R = output distance from view centre in pixels.
// Forward (rev = 0): source radius = f * tan(R / f)    -> edges move INWARD
// Reverse (rev = 1): source radius = f * atan(R / f)   -> edges move OUTWARD (exact inverse)
vec4 ocSample(vec2 offPx, float f, float Z, vec2 c, vec2 res, float rev) {
    vec2 uv = vTex + offPx * uTexelSize;
    vec2 d = (uv - c) * res * Z;
    // kf-lint-ignore: div-guard f is the focal length in px, always >= a positive minimum set above
    float a = max(length(d) / f, 0.0001);
    float k;
    if (rev < 0.5) {
        k = tan(min(a, OC_HMAX)) / a;
    } else {
        k = atan(a) / a;
    }
    // kf-lint-ignore: div-guard res is the frame size in pixels (>= 1)
    vec2 src = c + d * k / res;
    return ocFetch(src);
}

void main() {
    vec2 res = 1.0 / max(uTexelSize, vec2(0.0001));
    vec2 c = vec2(uViewCenterX, uViewCenterY);
    float rev = (uReverseLens > 0.5) ? 1.0 : 0.0;

    float S;
    if (uFovOrientation < 0.5) {
        S = 0.5 * res.x;
    } else if (uFovOrientation < 1.5) {
        S = 0.5 * res.y;
    } else {
        S = 0.5 * length(res);
    }
    S = max(S, 1.0);

    float h = clamp(radians(uFov) * 0.5, 0.0, OC_HMAX);
    if (h < 0.001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }
    float f = S / max(tan(h), 0.0001);

    // Resize: in reverse mode the edges move outward, so the output grows to keep the source corners.
    float Z = 1.0;
    if (rev > 0.5 && uResize > 0.5) {
        float cap = 2.0;
        if (uResize > 2.5) {
            cap = 16.0;
        } else if (uResize > 1.5) {
            cap = 4.0;
        }
        vec2 far = vec2(max(c.x, 1.0 - c.x), max(c.y, 1.0 - c.y)) * res;
        // kf-lint-ignore: div-guard f is the focal length in px, always > 0
        float rc = length(far) / f;
        float need = cap;
        if (rc < 1.5) {
            // kf-lint-ignore: div-guard rc >= 0 and the branch is only reached for rc < 1.5; tan(rc)/rc -> 1 near 0, rc is a length of the far corner (> 0)
            need = tan(rc) / rc;
        }
        Z = clamp(need, 1.0, cap);
    }

    vec4 col;
    if (uOptimalPixels > 0.5) {
        // 4-tap rotated-grid supersampling through the exact mapping.
        col = ocSample(vec2( 0.125,  0.375), f, Z, c, res, rev)
            + ocSample(vec2(-0.125, -0.375), f, Z, c, res, rev)
            + ocSample(vec2( 0.375, -0.125), f, Z, c, res, rev)
            + ocSample(vec2(-0.375,  0.125), f, Z, c, res, rev);
        col *= 0.25;
    } else {
        col = ocSample(vec2(0.0), f, Z, c, res, rev);
    }
    gl_FragColor = col;
}
