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

uniform float uAmount; uniform float uCenterX; uniform float uCenterY; uniform float uRadius; uniform float uInsideRadius;
uniform float uWaveWidth; uniform float uWaveWidthEnd; uniform float uHeight; uniform float uPerpHeight;
uniform float uSpeed; uniform float uPhase; uniform float uFalloff; uniform float uWaveform; uniform float uTwirl;
uniform float uIntensity;
uniform float uLightLevel; uniform float uLightWidth; uniform float uLightFocus; uniform float uLightAngle;
uniform float uLightElevation; uniform float uAmbient; uniform float uApplyMode;
uniform float uPin; uniform float uPinWidth; uniform float uEdge;
uniform float uEnvMode; uniform float uStartTime; uniform float uRise; uniform float uHold;
uniform float uRelease; uniform float uGap; uniform float uMorphTime; uniform float uShape;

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
    float span = uRise + uHold + uRelease;
    float lt = kfLocalTime(uTime, uStartTime, span, uGap, uEnvMode);
    float lvl = kfEnvLevel(lt, uRise, uHold, uRelease, uShape, uEnvMode);
    float strength = clamp(uAmount, 0.0, 1.0) * lvl;
    if (strength < 0.00001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }
    float mp = kfMorph(lt, uMorphTime, uShape);
    float ww = max(mix(uWaveWidth, uWaveWidthEnd, mp), 2.0);

    vec2 center = vec2(uCenterX, uCenterY);
    vec2 rp = vec2((vTex.x - center.x) * refW, (vTex.y - center.y) * refW / max(aspect, 0.0001));
    float r = length(rp);
    vec2 dir = r > 0.0001 ? rp / r : vec2(0.0);

    float inner = min(uInsideRadius, uRadius - 1.0);
    float m = 1.0 - smoothstep(max(inner, 0.0), max(uRadius, 1.0), r);
    float fp = uFalloff * 0.01;
    float expn = fp >= 0.0 ? 1.0 + 2.0 * fp : 1.0 / max(1.0 + 2.0 * (-fp), 0.0001);
    m = pow(max(m, 0.0), expn);
    float edgeDist = min(min(vTex.x, 1.0 - vTex.x), min(vTex.y, 1.0 - vTex.y));
    if (uPin > 0.5 && uPin < 1.5) m *= smoothstep(0.0, max(uPinWidth * 0.005, 0.001), edgeDist);
    if (uPin > 1.5) m *= smoothstep(0.0, max(uPinWidth * 0.01 * uRadius, 1.0), r);

    float ph = r / ww - uSpeed * uTime + uPhase;
    float w = rpWave(ph, uWaveform);
    float wc = rpWave(ph + 0.25, uWaveform);
    float inten = uIntensity < 0.5 ? 0.5 : (uIntensity < 1.5 ? 1.0 : 2.0);
    float hPx = uHeight * 0.01 * ww * 0.12 * inten * strength;
    float pPx = uPerpHeight * 0.01 * ww * 0.12 * inten * strength;
    float dr = hPx * w * m;
    float tw = uTwirl < 0.5 ? 0.0 : (uTwirl < 1.5 ? 0.5 : (uTwirl < 2.5 ? 1.5 : 3.0));
    float ang = tw * w * m * strength;
    vec2 perp = vec2(-dir.y, dir.x);
    vec2 pos = dir * (r - dr) + perp * (pPx * wc * m);
    float ca = cos(ang);
    float sa = sin(ang);
    pos = vec2(ca * pos.x - sa * pos.y, sa * pos.x + ca * pos.y);
    vec2 src = center + vec2(pos.x, pos.y * aspect) / max(refW, 1.0);
    if (r < 0.0001) src = vTex;

    vec4 c = kfWrapSample(uTexture, src, uEdge, uEdge);

    // Lighting from the wave slope (approximation of the BCC light controls).
    if (uLightLevel > 0.001 && c.a > 0.0001) {
        float e = 0.01;
        float dw = (rpWave(ph + e, uWaveform) - rpWave(ph - e, uWaveform)) / (2.0 * e);
        float slope = dw * uHeight * 0.0012 * inten * strength;
        vec2 ldir = vec2(cos(radians(uLightAngle)), sin(radians(uLightAngle)));
        float lit = clamp(dot(-dir * slope, ldir) * 8.0, -1.0, 1.0);
        float sharp = mix(1.0, 6.0, clamp((uLightFocus + 100.0) * 0.005, 0.0, 1.0));
        float spec = pow(max(lit, 0.0), sharp) * clamp(uLightWidth * 0.025, 0.0, 4.0);
        spec *= 1.0 - 0.5 * clamp(uLightElevation * 0.01, 0.0, 1.0);
        float L = uLightLevel * 0.01 * m * spec;
        vec3 rgb = kfUnpremul(c);
        float amb = clamp(uAmbient * 0.01, 0.0, 1.0);
        rgb *= mix(0.5 + 0.5 * lit, 1.0, amb);
        if (uApplyMode < 0.5) rgb *= 1.0 + L;
        else if (uApplyMode < 1.5) rgb += vec3(L);
        else if (uApplyMode < 2.5) rgb = 1.0 - (1.0 - rgb) * (1.0 - clamp(L, 0.0, 1.0));
        else rgb *= 1.0 - clamp(uLightLevel * 0.01 * m * max(-lit, 0.0), 0.0, 1.0);
        c = kfPremul(rgb, c.a);
    }
    gl_FragColor = c;
}
