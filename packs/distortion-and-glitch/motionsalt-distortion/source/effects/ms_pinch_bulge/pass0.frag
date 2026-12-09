#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform vec2 uTexelSize;
uniform float uCenterX;
uniform float uCenterY;
uniform float uRadius;
uniform float uStrength;
uniform float uTaper;
uniform float uPinEdges;
uniform float uEdgeMode;
uniform float uEdgeCrop;
uniform float uQuality;

// Smooth falloff that is zero at the radius boundary and one at the center.
float pbFalloff(float r) {
    float t = clamp(1.0 - r, 0.0, 1.0);
    float smoothT = t * t * (3.0 - 2.0 * t);
    float exponent = mix(0.35, 3.0, clamp(uTaper * 0.01, 0.0, 1.0));
    return pow(max(smoothT, 0.0), exponent);
}

// Keep the outer frame boundary fixed with a soft transition rather than a seam.
float pbEdgePin(vec2 uv) {
    vec2 edgeDistance = min(uv, 1.0 - uv);
    float nearestEdge = min(edgeDistance.x, edgeDistance.y);
    return smoothstep(0.0, 0.05, nearestEdge);
}

// The source image is premultiplied and may be padded by transparent canvas space.
// Find the visible layer bounds before applying any wrap mode.
float pbScan(vec2 origin, vec2 direction) {
    float stepLength = 0.5 / 12.0;
    float hi = -1.0;
    float lo = 0.0;
    for (int i = 0; i < 12; i++) {
        float t = (float(i) + 1.0) * stepLength;
        if (texture2D(uTexture, clamp(origin + direction * t, 0.0, 1.0)).a > 0.02) {
            hi = t;
            lo = t - stepLength;
            break;
        }
    }
    if (hi < 0.0) {
        return -1.0;
    }
    for (int j = 0; j < 5; j++) {
        float m = 0.5 * (lo + hi);
        if (texture2D(uTexture, clamp(origin + direction * m, 0.0, 1.0)).a > 0.02) {
            hi = m;
        } else {
            lo = m;
        }
    }
    return hi;
}

// 1 = stretch, 2 = mirror, 3 = repeat. The bounds already include edge crop.
vec2 pbWrapRect(vec2 uv, float mode, vec2 lo, vec2 hi) {
    vec2 span = max(hi - lo, vec2(0.01));
    if (mode < 1.5) {
        return clamp(uv, lo, hi);
    }
    vec2 t = (uv - lo) / span;
    if (mode < 2.5) {
        vec2 m = mod(mod(t, 2.0) + 2.0, 2.0);
        return lo + clamp(1.0 - abs(m - 1.0), 0.0, 1.0) * span;
    }
    return lo + clamp(fract(t), 0.0, 1.0) * span;
}

vec2 pbMap(vec2 outputUv) {
    vec2 center = vec2(clamp(uCenterX * 0.01, 0.0, 1.0),
                       clamp(uCenterY * 0.01, 0.0, 1.0));
    // Radius is expressed in frame-height units, so one control stays circular
    // across portrait, landscape, and square resolutions.
    float aspect = uTexelSize.y / max(uTexelSize.x, 0.0001);
    vec2 frameOffset = vec2((outputUv.x - center.x) * aspect,
                            outputUv.y - center.y);
    float radius = max(uRadius * 0.01, 0.0001);
    float normalizedRadius = length(frameOffset) / radius;
    if (normalizedRadius >= 1.0) {
        return outputUv;
    }

    float falloff = pbFalloff(normalizedRadius);
    if (uPinEdges > 0.5) {
        falloff *= pbEdgePin(outputUv);
    }

    float signedStrength = clamp(uStrength * 0.01, -1.0, 1.0);
    float scale;
    if (signedStrength < 0.0) {
        // A power-law radial remap makes the center a sharp cusp: pixels just
        // away from the exact center sample much farther out, so the center
        // does not remain a broad, flat patch at high pinch values.
        float pinchAmount = -signedStrength;
        float pinchPower = mix(1.0, 0.08, pinchAmount);
        float q = clamp(normalizedRadius, 0.0, 1.0);
        float sharpRadius = pow(max(q, 0.0001), pinchPower);
        float shapedRadius = mix(q, sharpRadius, falloff);
        scale = (q > 0.0001) ? shapedRadius / q : 1.0;
        scale = min(scale, 64.0);
    } else {
        // Bulge maps toward the center and remains bounded at high strength.
        scale = max(1.0 - signedStrength * falloff, 0.02);
    }

    vec2 mappedOffset = frameOffset * scale;
    return center + vec2(mappedOffset.x / max(aspect, 0.0001), mappedOffset.y);
}

vec4 pbSample(vec2 outputUv, vec2 wrapLo, vec2 wrapHi) {
    vec2 sourceUv = pbMap(outputUv);
    if (uEdgeMode < 0.5) {
        return texture2D(uTexture, clamp(sourceUv, 0.0, 1.0));
    }
    return texture2D(uTexture, clamp(pbWrapRect(sourceUv, uEdgeMode, wrapLo, wrapHi), 0.0, 1.0));
}

void main() {
    // Strength zero is an exact passthrough.
    if (abs(uStrength) < 0.0001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }

    vec2 wrapLo = vec2(0.0);
    vec2 wrapHi = vec2(1.0);
    if (uEdgeMode > 0.5) {
        float left = pbScan(vec2(0.0, 0.5), vec2(1.0, 0.0));
        float right = pbScan(vec2(1.0, 0.5), vec2(-1.0, 0.0));
        float top = pbScan(vec2(0.5, 0.0), vec2(0.0, 1.0));
        float bottom = pbScan(vec2(0.5, 1.0), vec2(0.0, -1.0));
        if (left >= 0.0 && right >= 0.0) {
            wrapLo.x = left;
            wrapHi.x = 1.0 - right;
        }
        if (top >= 0.0 && bottom >= 0.0) {
            wrapLo.y = top;
            wrapHi.y = 1.0 - bottom;
        }
        vec2 layerSpan = max(wrapHi - wrapLo, vec2(0.01));
        vec2 crop = min(uTexelSize * uEdgeCrop, layerSpan * 0.49);
        vec2 croppedLo = wrapLo + crop;
        vec2 croppedHi = wrapHi - crop;
        // Unlike the layer-local wrap behavior used by Ripple, this effect
        // deliberately wraps every output pixel, including transparent canvas
        // space outside the detected layer, so the wrap can fill the screen.
        wrapLo = croppedLo;
        wrapHi = croppedHi;
    }

    if (uQuality < 0.5) {
        gl_FragColor = pbSample(vTex, wrapLo, wrapHi);
        return;
    }

    // Rotated 4-tap supersampling for high-quality preview/export.
    vec2 texel = uTexelSize;
    vec4 color = pbSample(vTex + texel * vec2(0.125, 0.375), wrapLo, wrapHi);
    color += pbSample(vTex + texel * vec2(-0.125, -0.375), wrapLo, wrapHi);
    color += pbSample(vTex + texel * vec2(0.375, -0.125), wrapLo, wrapHi);
    color += pbSample(vTex + texel * vec2(-0.375, 0.125), wrapLo, wrapHi);
    gl_FragColor = color * 0.25;
}
