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

// Pass 5 (full size): normals from the height field, Fresnel rim + subsurface core, Blinn-Phong wet specular.

float crH(vec2 h, float asp) {
    return texture2D(uTexture, clamp(crFromH(h, asp), 0.0, 1.0)).r;
}

void main() {
    crLoad();
    float asp = crAspect(uTexelSize);
    vec2 hp = crToH(vTex, asp);
    float hC = crH(hp, asp);
    if (hC <= 0.015) {
        gl_FragColor = vec4(0.0);
        return;
    }
    float hL = crH(hp + vec2(-1.0, 0.0), asp);
    float hR = crH(hp + vec2(1.0, 0.0), asp);
    float hU = crH(hp + vec2(0.0, -1.0), asp);
    float hD = crH(hp + vec2(0.0, 1.0), asp);
    float ripple = sin(hp.x * 0.14 + cos(hp.y * 0.12) * 1.8) * 0.045 * hC;
    vec3 n = vec3((hL - hR) * 4.6 + cos(hp.x * 0.14 + hp.y * 0.09) * 0.14 * hC,
                  (hU - hD) * 4.6 + sin(hp.y * 0.15 - hp.x * 0.08) * 0.14 * hC,
                  1.0);
    n = n / max(length(n), 0.0001);
    // key light (harness: top-right-ish, y down) from Light Angle / Light Height
    float la = uLightAngle * 0.0174533;
    vec3 l = vec3(0.738 * cos(la), -0.738 * sin(la), max(uLightHeight, 0.05));
    l = l / max(length(l), 0.0001);
    vec3 hv = vec3(l.x, l.y, l.z + 1.0);
    hv = hv / max(length(hv), 0.0001);
    float fres = pow(max(1.0 - max(n.z, 0.0), 0.0), 1.65);
    float nl = max(0.0, dot(n, l));
    float thick = min(1.0, hC * 1.15 + ripple);
    float edgeMix = min(1.0, fres * 1.35 + (1.0 - thick) * 0.55);
    vec3 col = cCore * (0.45 + 0.65 * nl) * (1.0 - edgeMix) + cRim * edgeMix * (0.75 + 0.45 * nl);
    float specGain = cGloss * 1.45;
    float spec = pow(max(dot(n, hv), 0.0), 38.0) * specGain;
    float sec = pow(max(n.x * 0.35 + n.y * 0.55 + n.z * 0.75, 0.0), 28.0) * (specGain * 0.25);
    float ts = spec + sec;
    col = vec3(col.r + ts, col.g + ts * 0.82, col.b + ts * 0.82);
    float a = min(1.0, hC * 4.5);
    gl_FragColor = kfPremul(col, a);
}
