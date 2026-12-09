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

// Box blur (horizontal), 17 taps spanning the harness box width (2r+1 harness px).

void main() {
    crLoad();
    float asp = crAspect(uTexelSize);
    float r = min(8.0, floor(max(cVisc, 1.0) + 0.5));
    float wb = 2.0 * r + 1.0;
    vec2 ax = vec2(1.0 / max(380.0 * asp, 0.0001), 0.0);
    float sum = 0.0;
    for (int k = 0; k < 17; k++) {
        float o = (float(k) - 8.0) * (wb / 17.0);
        sum += texture2D(uTexture, clamp(vTex + ax * o, 0.0, 1.0)).r;
    }
    float v = sum / 17.0;
    gl_FragColor = vec4(v, 0.0, 0.0, 1.0);
}
