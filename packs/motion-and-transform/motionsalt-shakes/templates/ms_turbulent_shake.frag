#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

//@include shared/shake.glsl
//@include shared/envelope.glsl
//@include shared/noise2.glsl
//@include shared/shakecore.glsl

uniform sampler2D uTexture;
varying vec2 vTex;
uniform float uTime;
uniform vec2 uTexelSize;

uniform float uType; uniform float uAmount; uniform float uSize; uniform float uSizeEnd;
uniform float uOffsetX; uniform float uOffsetY; uniform float uComplexity;
uniform float uEvolution; uniform float uEvolutionSpeed; uniform float uCycle; uniform float uCycleRevs;
uniform float uSeed; uniform float uPinning; uniform float uEdge;
uniform float uEnvMode; uniform float uStartTime; uniform float uRise; uniform float uHold;
uniform float uRelease; uniform float uGap; uniform float uMorphTime; uniform float uShape;

float tbPin(vec2 uv, float mode) {
    float band = 0.12;
    float ex = min(uv.x, 1.0 - uv.x);
    float ey = min(uv.y, 1.0 - uv.y);
    if (mode < 0.5) return 1.0;
    if (mode < 1.5) return smoothstep(0.0, band, min(ex, ey));
    if (mode < 2.5) return smoothstep(0.0, band, ex);
    if (mode < 3.5) return smoothstep(0.0, band, ey);
    if (mode < 4.5) return smoothstep(0.0, band, uv.x);
    if (mode < 5.5) return smoothstep(0.0, band, 1.0 - uv.x);
    if (mode < 6.5) return smoothstep(0.0, band, 1.0 - uv.y);
    return smoothstep(0.0, band, uv.y);
}

void main() {
    float aspect = kfAspect(uTexelSize);
    float refW = kfRefWidth();
    float span = uRise + uHold + uRelease;
    float lt = kfLocalTime(uTime, uStartTime, span, uGap, uEnvMode);
    float lvl = kfEnvLevel(lt, uRise, uHold, uRelease, uShape, uEnvMode);
    float amount = uAmount * lvl;
    if (amount < 0.00001) {
        gl_FragColor = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
        return;
    }
    float mp = kfMorph(lt, uMorphTime, uShape);
    float size = max(mix(uSize, uSizeEnd, mp), 1.0);
    vec2 px = vec2(vTex.x * refW, vTex.y * refW / max(aspect, 0.0001));
    float smoother = (uType > 2.5 && uType < 5.5) ? 1.0 : 0.0;
    vec2 q = px / size + vec2(uOffsetX, uOffsetY);
    if (uType > 7.5) q = q.yx;

    float e = uEvolution + uEvolutionSpeed * uTime;
    float cyc = max(floor(uCycleRevs + 0.5), 1.0);
    float e0 = floor(e);
    float ef = e - e0;
    float ia = uCycle > 0.5 ? mod(e0, cyc) : mod(e0, 64.0);
    float ib = uCycle > 0.5 ? mod(e0 + 1.0, cyc) : mod(e0 + 1.0, 64.0);
    float sA = uSeed + ia * 11.0;
    float sB = uSeed + ib * 11.0;
    float w = kfFade(ef, smoother);
    float n1 = kfFbm2(q, sA, uComplexity, smoother);
    float n2 = kfFbm2(q + vec2(41.7, 23.3), sA + 57.0, uComplexity, smoother);
    if (ef > 0.0001) {
        n1 = mix(n1, kfFbm2(q, sB, uComplexity, smoother), w);
        n2 = mix(n2, kfFbm2(q + vec2(41.7, 23.3), sB + 57.0, uComplexity, smoother), w);
    }

    vec2 centered = (vTex - 0.5) * 2.0;
    vec2 d = vec2(n1, n2);
    if (uType > 0.5 && uType < 1.5) d = centered * n1;
    else if (uType > 1.5 && uType < 2.5) d = vec2(-centered.y, centered.x) * n1;
    else if (uType > 3.5 && uType < 4.5) d = centered * n1;
    else if (uType > 4.5 && uType < 5.5) d = vec2(-centered.y, centered.x) * n1;
    else if (uType > 5.5 && uType < 6.5) d = vec2(0.0, n1);
    else if (uType > 6.5 && uType < 7.5) d = vec2(n1, 0.0);
    else if (uType > 7.5) d = vec2(n2, n1);

    float mask = tbPin(vTex, uPinning);
    vec2 dUv = vec2(d.x, d.y * aspect) * (amount * mask / max(refW, 1.0));
    gl_FragColor = kfWrapSample(uTexture, vTex + dUv, uEdge, uEdge);
}
