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
const float kb_uEnvMode = 0.000000;
const float kb_uStartTime = 0.000000;
const float kb_uRise = 0.000000;
const float kb_uHold = 0.000000;
const float kb_uRelease = 0.500000;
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

void main() {
    float aspect = kfAspect(uTexelSize);
    float refW = kfRefWidth();
    float span = kb_uRise + kb_uHold + kb_uRelease;
    float lt = kfLocalTime(uTime, kb_uStartTime, span, kb_uGap, kb_uEnvMode);
    float lvl = kfEnvLevel(lt, kb_uRise, kb_uHold, kb_uRelease, kb_uShape, kb_uEnvMode);
    float strength = clamp((1.000000 * uAmount * 0.01), 0.0, 1.0) * lvl;
    if (strength < 0.00001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }
    float mp = kfMorph(lt, kb_uMorphTime, kb_uShape);
    float ww = max(mix(kb_uWaveWidth, kb_uWaveWidthEnd, mp), 2.0);

    vec2 center = vec2(kb_uCenterX, kb_uCenterY);
    vec2 rp = vec2((vTex.x - center.x) * refW, (vTex.y - center.y) * refW / max(aspect, 0.0001));
    float r = length(rp);
    vec2 dir = r > 0.0001 ? rp / r : vec2(0.0);

    float inner = min(kb_uInsideRadius, kb_uRadius - 1.0);
    float m = 1.0 - smoothstep(max(inner, 0.0), max(kb_uRadius, 1.0), r);
    float fp = kb_uFalloff * 0.01;
    float expn = fp >= 0.0 ? 1.0 + 2.0 * fp : 1.0 / max(1.0 + 2.0 * (-fp), 0.0001);
    m = pow(max(m, 0.0), expn);
    float edgeDist = min(min(vTex.x, 1.0 - vTex.x), min(vTex.y, 1.0 - vTex.y));
    if (kb_uPin > 0.5 && kb_uPin < 1.5) m *= smoothstep(0.0, max(kb_uPinWidth * 0.005, 0.001), edgeDist);
    if (kb_uPin > 1.5) m *= smoothstep(0.0, max(kb_uPinWidth * 0.01 * kb_uRadius, 1.0), r);

    float ph = r / ww - (0.600000 * uSpeed * 0.01) * uTime + kb_uPhase;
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

    vec4 c = kfWrapSample(uTexture, src, kb_uEdge, kb_uEdge);

    // Lighting from the wave slope (approximation of the BCC light controls).
    if (kb_uLightLevel > 0.001 && c.a > 0.0001) {
        float e = 0.01;
        float dw = (rpWave(ph + e, kb_uWaveform) - rpWave(ph - e, kb_uWaveform)) / (2.0 * e);
        float slope = dw * kb_uHeight * 0.0012 * inten * strength;
        vec2 ldir = vec2(cos(radians(kb_uLightAngle)), sin(radians(kb_uLightAngle)));
        float lit = clamp(dot(-dir * slope, ldir) * 8.0, -1.0, 1.0);
        float sharp = mix(1.0, 6.0, clamp((kb_uLightFocus + 100.0) * 0.005, 0.0, 1.0));
        float spec = pow(max(lit, 0.0), sharp) * clamp(kb_uLightWidth * 0.025, 0.0, 4.0);
        spec *= 1.0 - 0.5 * clamp(kb_uLightElevation * 0.01, 0.0, 1.0);
        float L = kb_uLightLevel * 0.01 * m * spec;
        vec3 rgb = kfUnpremul(c);
        float amb = clamp(kb_uAmbient * 0.01, 0.0, 1.0);
        rgb *= mix(0.5 + 0.5 * lit, 1.0, amb);
        if (kb_uApplyMode < 0.5) rgb *= 1.0 + L;
        else if (kb_uApplyMode < 1.5) rgb += vec3(L);
        else if (kb_uApplyMode < 2.5) rgb = 1.0 - (1.0 - rgb) * (1.0 - clamp(L, 0.0, 1.0));
        else rgb *= 1.0 - clamp(kb_uLightLevel * 0.01 * m * max(-lit, 0.0), 0.0, 1.0);
        c = kfPremul(rgb, c.a);
    }
    gl_FragColor = c;
}
