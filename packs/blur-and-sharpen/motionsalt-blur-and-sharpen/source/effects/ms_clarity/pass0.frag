#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform vec2 uTexelSize;
uniform float uClarity;

//@include shared/premul.glsl

// Ported from the Clarity / Structure harness (WebGL2) to GLSL ES 1.00.
// Perceptual (gamma 2.2) luminance, golden-angle bilateral bases, soft-knee detail bands.
vec3 csToLinear(vec3 c) {
    return vec3(pow(max(c.r, 0.0), 2.2), pow(max(c.g, 0.0), 2.2), pow(max(c.b, 0.0), 2.2));
}

vec3 csToSrgb(vec3 c) {
    return vec3(pow(max(c.r, 0.0), 0.4545454), pow(max(c.g, 0.0), 0.4545454), pow(max(c.b, 0.0), 0.4545454));
}

float csLum(vec3 lin) {
    return dot(lin, vec3(0.2126, 0.7152, 0.0722));
}

// Interleaved gradient noise: rotates the tap pattern per pixel so no rings show.
float csIgn(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}

// Perceptual luminance of an (unpremultiplied) tap.
float csPerc(vec4 t) {
    vec3 lin = csToLinear(kfUnpremul(t));
    return sqrt(clamp(csLum(lin), 0.0, 1.0));
}

// Radii are fractions of the frame HEIGHT so the look is the same at any resolution
// (harness: 4.5 px and 32 px on a 1080 px high frame).
const float CS_FINE_R = 0.004167;
const float CS_COARSE_R = 0.029630;

void main() {
    vec4 src = texture2D(uTexture, vTex);
    if (abs(uClarity) < 0.01 || src.a < 0.0001) {
        gl_FragColor = src;
        return;
    }
    vec2 fix = vec2(uTexelSize.x / max(uTexelSize.y, 0.000001), 1.0);
    vec3 linCenter = csToLinear(kfUnpremul(src));
    float lumCenter = csLum(linCenter);
    float percCenter = sqrt(clamp(lumCenter, 0.0, 1.0));

    float fineSum = 0.0;
    float fineWeight = 0.0;
    float coarseSum = 0.0;
    float coarseWeight = 0.0;
    float sigmaFine2 = 2.0 * 0.14 * 0.14;
    float sigmaCoarse2 = 2.0 * 0.25 * 0.25;

    float rotAngle = csIgn(gl_FragCoord.xy) * 6.2831853;
    float cA = cos(rotAngle);
    float sA = sin(rotAngle);
    mat2 rotMat = mat2(cA, -sA, sA, cA);

    for (int i = 0; i < 32; i++) {
        float fi = float(i) + 0.5;
        float rNorm = sqrt(max(fi / 32.0, 0.0));
        float theta = fi * 2.39996323;
        vec2 dir = rotMat * vec2(cos(theta), sin(theta)) * rNorm;
        float wSpatial = exp(-2.1 * rNorm * rNorm);

        vec4 tf = texture2D(uTexture, clamp(vTex + dir * CS_FINE_R * fix, 0.0, 1.0));
        float percFine = csPerc(tf);
        float dFine = percFine - percCenter;
        float wFine = wSpatial * tf.a * exp(-(dFine * dFine) / sigmaFine2);
        fineSum += percFine * wFine;
        fineWeight += wFine;

        vec4 tc = texture2D(uTexture, clamp(vTex + dir * CS_COARSE_R * fix, 0.0, 1.0));
        float percCoarse = csPerc(tc);
        float dCoarse = percCoarse - percCenter;
        float wCoarse = wSpatial * tc.a * exp(-(dCoarse * dCoarse) / sigmaCoarse2);
        coarseSum += percCoarse * wCoarse;
        coarseWeight += wCoarse;
    }

    float baseFine = (fineWeight > 0.00001) ? fineSum / fineWeight : percCenter;
    float baseCoarse = (coarseWeight > 0.00001) ? coarseSum / coarseWeight : baseFine;

    float clarityBand = baseFine - baseCoarse;
    // Soft-knee compression prevents harsh halo clipping.
    clarityBand = clarityBand / (1.0 + abs(clarityBand) * 1.8);
    // Midtone bell weighting protects shadows and specular highlights.
    float midtoneWeight = pow(clamp(4.0 * percCenter * (1.0 - percCenter), 0.0, 1.0), 0.85)
                        * smoothstep(1.0, 0.72, percCenter);
    float clarityDelta = clarityBand * (uClarity / 100.0) * 1.50 * midtoneWeight;

    float newPerc = clamp(percCenter + clarityDelta, 0.0, 1.0);
    float newLum = newPerc * newPerc;
    vec3 outLinear = linCenter * (newLum / max(lumCenter, 0.00001));
    gl_FragColor = kfPremul(csToSrgb(outLinear), src.a);
}
