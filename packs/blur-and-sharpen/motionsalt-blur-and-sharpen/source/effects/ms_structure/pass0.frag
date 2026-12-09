#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform vec2 uTexelSize;
uniform float uStructure;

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

// 4.5 px on a 1080 px high frame, as a fraction of frame height.
const float CS_FINE_R = 0.004167;

void main() {
    vec4 src = texture2D(uTexture, vTex);
    if (abs(uStructure) < 0.01 || src.a < 0.0001) {
        gl_FragColor = src;
        return;
    }
    vec2 fix = vec2(uTexelSize.x / max(uTexelSize.y, 0.000001), 1.0);
    vec3 linCenter = csToLinear(kfUnpremul(src));
    float lumCenter = csLum(linCenter);
    float percCenter = sqrt(clamp(lumCenter, 0.0, 1.0));

    float fineSum = 0.0;
    float fineWeight = 0.0;
    float sigmaFine2 = 2.0 * 0.14 * 0.14;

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
    }

    float baseFine = (fineWeight > 0.00001) ? fineSum / fineWeight : percCenter;
    float structBand = percCenter - baseFine;
    structBand = structBand / (1.0 + abs(structBand) * 3.0);
    float structDelta = structBand * (uStructure / 100.0) * 1.75;

    float newPerc = clamp(percCenter + structDelta, 0.0, 1.0);
    float newLum = newPerc * newPerc;
    vec3 outLinear = linCenter * (newLum / max(lumCenter, 0.00001));
    gl_FragColor = kfPremul(csToSrgb(outLinear), src.a);
}
