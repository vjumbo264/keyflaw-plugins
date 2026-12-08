#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

//@include shared/shake.glsl
//@include shared/envelope.glsl
//@include shared/shakecore.glsl

uniform sampler2D uTexture;
varying vec2 vTex;
uniform float uTime;
uniform vec2 uTexelSize;

// baked preset values (original After Effects preset)
uniform float uAmount;
uniform float uSpeed;
uniform float uDuration;
const float kb_uCenterX = 0.500000;
const float kb_uCenterY = 0.500000;
const float kb_uRadius = 550.000000;
const float kb_uInsideRadius = 500.000000;
const float kb_uWaveWidth = 115.000000;
const float kb_uWaveWidthEnd = 1000.000000;
const float kb_uHeight = 45.000000;
const float kb_uPerpHeight = 0.000000;
const float kb_uPhase = 0.000000;
const float kb_uFalloff = 100.000000;
const float kb_uWaveform = 0.000000;
const float kb_uTwirl = 0.000000;
const float kb_uIntensity = 1.000000;
const float kb_uLightLevel = 15.000000;
const float kb_uLightWidth = 40.000000;
const float kb_uLightFocus = 30.000000;
const float kb_uLightAngle = 90.000000;
const float kb_uLightElevation = 75.000000;
const float kb_uAmbient = 100.000000;
const float kb_uApplyMode = 1.000000;
const float kb_uPin = 0.000000;
const float kb_uPinWidth = 50.000000;
const float kb_uEdge = 0.000000;
uniform float uStartTime;
const float kb_uGap = 0.000000;
const float kb_uMorphTime = 0.370000;
const float kb_uShape = 0.000000;











// Wave shapes, phase in turns, result -1..1. 0 Sine 1 Triangle 2 Square 3 Sawtooth 4 Circle 5 Semicircle 6 Uncircle 7 Half Sine
float rpWave(float ph, float wf) {
    float x = fract(ph);
    float u = 2.0 * fract(2.0 * x) - 1.0;
    float arc = sqrt(max(1.0 - u * u, 0.0));
    if (wf < 0.5) return sin(6.2831853 * x);
    if (wf < 1.5) return 4.0 * abs(fract(x - 0.25) - 0.5) - 1.0;
    if (wf < 2.5) return clamp(sin(6.2831853 * x) * 4.0, -1.0, 1.0);
    if (wf < 3.5) return 2.0 * x - 1.0;
    if (wf < 4.5) return (x < 0.5 ? 1.0 : -1.0) * arc;
    if (wf < 5.5) return arc * 2.0 - 1.0;
    if (wf < 6.5) return 1.0 - arc * 2.0;
    return abs(sin(6.2831853 * x)) * 2.0 - 1.0;
}

float rpSmooth(float a, float b, float x) {
    float t = clamp((x - a) / max(b - a, 0.0001), 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

vec4 kbShade(float uT) {
    float aspect = kfAspect(uTexelSize);
    float refW = kfRefWidth();
    float span = 0.0 + 0.0 + uDuration;
    float lt = kfLocalTime(uT, uStartTime, span, kb_uGap, (uDuration > 0.0001 ? 1.0 : 0.0));
    float lvl = kfEnvLevel(lt, 0.0, 0.0, uDuration, kb_uShape, (uDuration > 0.0001 ? 1.0 : 0.0));
    float strength = clamp((1.000000 * uAmount * 0.01), 0.0, 1.0) * lvl;
    if (strength < 0.00001) {
        return texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    }
    float mp = kfMorph(lt, kb_uMorphTime, kb_uShape);
    float ww = max(mix(kb_uWaveWidth, kb_uWaveWidthEnd, mp), 2.0);

    vec2 center = vec2(kb_uCenterX, kb_uCenterY);
    vec2 rp = vec2((vTex.x - center.x) * refW, (vTex.y - center.y) * refW / max(aspect, 0.0001));
    float r = length(rp);
    vec2 dir = r > 0.0001 ? rp / r : vec2(0.0);

    // Soft, wide fade-out (min 35% of the radius) so no visible circle edge; soft start at the centre.
    float R = max(kb_uRadius, 1.0);
    float inner = min(max(kb_uInsideRadius, 0.0), R - 1.0);
    float fadeStart = min(inner, R * 0.65);
    float m = 1.0 - rpSmooth(fadeStart, R, r);
    float fp = kb_uFalloff * 0.01;
    float expn = fp >= 0.0 ? 1.0 + 2.0 * fp : 1.0 / max(1.0 + 2.0 * (-fp), 0.0001);
    m = pow(max(m, 0.0), expn);
    m *= rpSmooth(0.0, max(min(ww * 0.5, R * 0.2), 1.0), r);
    float edgeDist = min(min(vTex.x, 1.0 - vTex.x), min(vTex.y, 1.0 - vTex.y));
    if (kb_uPin > 0.5 && kb_uPin < 1.5) m *= rpSmooth(0.0, max(kb_uPinWidth * 0.005, 0.001), edgeDist);
    if (kb_uPin > 1.5) m *= rpSmooth(0.0, max(kb_uPinWidth * 0.01 * R, 1.0), r);

    float ph = r / ww - (0.600000 * uSpeed * 0.01) * uT + kb_uPhase;
    float w = rpWave(ph, kb_uWaveform);
    float wc = rpWave(ph + 0.25, kb_uWaveform);
    float inten = kb_uIntensity < 0.5 ? 0.5 : (kb_uIntensity < 1.5 ? 1.0 : 2.0);
    float hPx = kb_uHeight * 0.01 * ww * 0.12 * inten * strength;
    float pPx = kb_uPerpHeight * 0.01 * ww * 0.12 * inten * strength;
    float dr = hPx * w * m;
    float tw = kb_uTwirl < 0.5 ? 0.0 : (kb_uTwirl < 1.5 ? 0.5 : (kb_uTwirl < 2.5 ? 1.5 : 3.0));
    float ang = tw * w * m * strength;
    vec2 perp = vec2(-dir.y, dir.x);
    vec2 pos = dir * (r - dr) + perp * (pPx * wc * m);
    float ca = cos(ang);
    float sa = sin(ang);
    pos = vec2(ca * pos.x - sa * pos.y, sa * pos.x + ca * pos.y);
    vec2 src = center + vec2(pos.x, pos.y * aspect) / max(refW, 1.0);
    if (r < 0.0001) src = vTex;

    // 4 rotated-grid taps (+-0.35 px) remove the stair-stepping that made the old ripple look cartoonish.
    vec2 o1 = vec2(0.35, 0.15) * uTexelSize;
    vec2 o2 = vec2(-0.15, 0.35) * uTexelSize;
    vec4 c = kfWrapSample(uTexture, src + o1, kb_uEdge, kb_uEdge)
           + kfWrapSample(uTexture, src - o1, kb_uEdge, kb_uEdge)
           + kfWrapSample(uTexture, src + o2, kb_uEdge, kb_uEdge)
           + kfWrapSample(uTexture, src - o2, kb_uEdge, kb_uEdge);
    c *= 0.25;

    // Water-like shading from the wave surface normal (Blinn-Phong highlight + gentle diffuse).
    if (kb_uLightLevel > 0.001 && c.a > 0.0001) {
        float e = 0.01;
        float dw = (rpWave(ph + e, kb_uWaveform) - rpWave(ph - e, kb_uWaveform)) / (2.0 * e);
        float slope = dw * hPx * m / max(ww, 1.0);
        vec3 n = normalize(vec3(-dir * slope * 3.0, 1.0) + 1e-5);
        float el = radians(mix(8.0, 90.0, clamp(kb_uLightElevation * 0.01, 0.0, 1.0)));
        float la = radians(kb_uLightAngle);
        vec3 ldir = normalize(vec3(cos(la) * cos(el), sin(la) * cos(el), sin(el)) + 1e-5);
        vec3 hv = normalize(ldir + vec3(0.0, 0.0, 1.0) + 1e-5);
        float focus = clamp((kb_uLightFocus + 100.0) * 0.005, 0.0, 1.0);
        float sharp = mix(4.0, 24.0, focus) / (0.5 + clamp(kb_uLightWidth, 0.0, 100.0) * 0.015);
        float spec = pow(max(dot(n, hv), 0.0001), sharp);
        float specFlat = pow(max(hv.z, 0.0001), sharp);
        float flat0 = max(ldir.z, 0.0001);
        float diff = dot(n, ldir) / flat0 - 1.0;
        float L = kb_uLightLevel * 0.01 * max(spec - specFlat * 0.75, 0.0) * 4.5;
        float amb = clamp(kb_uAmbient * 0.01, 0.0, 1.0);
        vec3 rgb = kfUnpremul(c);
        rgb *= 1.0 + (1.0 - amb) * clamp(diff, -0.6, 0.6);
        if (kb_uApplyMode < 0.5) rgb *= 1.0 + L;
        else if (kb_uApplyMode < 1.5) rgb += vec3(L);
        else if (kb_uApplyMode < 2.5) rgb = 1.0 - (1.0 - rgb) * (1.0 - clamp(L, 0.0, 1.0));
        else rgb *= 1.0 - clamp(kb_uLightLevel * 0.01 * (1.0 - spec) * 0.2 * abs(diff), 0.0, 1.0);
        c = kfPremul(clamp(rgb, 0.0, 4.0), c.a);
    }
    return c;
}

// ---- motion blur: temporal supersampling over the shutter interval (shared by every effect) ----
uniform float uMotionBlur;
float kbIgn(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); // kf-lint-ignore: res-literal interleaved gradient noise constants
}
void main() {
    float mb = clamp(uMotionBlur, 0.0, 300.0) * 0.01;
    if (mb < 0.001) {
        gl_FragColor = kbShade(uTime);
        return;
    }
    // 100 % = 1/48 s shutter (180 degrees at 24 fps). 6..16 taps, stratified with per-pixel jitter.
    float taps = floor(mix(6.0, 16.0, clamp(mb, 0.0, 1.0)) + 0.5);
    float shutter = mb * 0.0208333;
    float j = kbIgn(vTex / max(uTexelSize, vec2(0.00001)));
    vec4 acc = vec4(0.0);
    for (int i = 0; i < 16; i++) {
        if (float(i) >= taps) break;
        float f = (float(i) + j) / max(taps, 1.0) - 0.5;
        acc += kbShade(uTime + shutter * f);
    }
    gl_FragColor = acc / max(taps, 1.0);
}
