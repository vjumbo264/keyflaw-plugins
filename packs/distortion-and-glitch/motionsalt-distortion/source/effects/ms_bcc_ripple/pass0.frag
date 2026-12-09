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
uniform float uCenterX;
uniform float uCenterY;
uniform float uHeight;
uniform float uPerpHeight;
uniform float uWaveWidth;
uniform float uSpeed;
uniform float uPhase;
uniform float uRadius;
uniform float uInsideRadius;
uniform float uFalloff;
uniform float uWaveform;
uniform float uWaveDistortion;
uniform float uChaosBlend;
uniform float uChaosScale;
uniform float uLightLevel;
uniform float uLightFocus;
uniform float uLightAngle;
uniform float uLightColorR;
uniform float uLightColorG;
uniform float uLightColorB;
uniform float uChroma;
uniform float uDepthShading;
uniform float uLightOnTransparent;
uniform float uEdgeMode;

//@include shared/hash.glsl
//@include shared/noise2.glsl
//@include shared/wrap.glsl

// Ripple (port of BCC Ripple Studio). Closed form of time: phase = speed * 5.1 rad/s * t.
// 5.1 = 60 fps * 0.085 rad per frame, the harness constant. All distances are in units of the
// frame WIDTH so the look is the same at any resolution; the harness reference width is 640.

// Edge handling for the source fetch: 0 transparent, 1 mirror, 2 clamp.
vec4 rpFetch(vec2 uv) {
    if (uEdgeMode < 0.5) {
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        return texture2D(uTexture, clamp(uv, 0.0, 1.0)) * inside;
    } else if (uEdgeMode < 1.5) {
        return texture2D(uTexture, kfMirror(uv));
    }
    return texture2D(uTexture, clamp(uv, 0.0, 1.0));
}

// Returns vec2(value, slope) of the chosen waveform at phase theta.
vec2 rpWave(float theta, float type, float dist) {
    float dt = theta + dist * 0.45 * sin(theta);
    if (type < 0.5) {
        return vec2(sin(dt), cos(dt) * (1.0 + dist * 0.45 * cos(theta)));
    } else if (type < 1.5) {
        float nrm = fract(dt / 6.2831853);
        float tri = (nrm < 0.5) ? (nrm * 4.0 - 1.0) : (3.0 - nrm * 4.0);
        return vec2(tri, (nrm < 0.5) ? 1.27 : -1.27);
    } else if (type < 2.5) {
        float s = sin(dt);
        float shaped = sign(s) * pow(max(abs(s), 0.0), 0.55);
        return vec2(shaped, cos(dt) * 1.35);
    }
    float s2 = sin(dt);
    float e = exp(clamp(2.0 * 3.2 * s2, -30.0, 30.0));
    float th = 1.0 - 2.0 / (e + 1.0);
    return vec2(th, cos(dt) * 3.2 * (1.0 - th * th));
}

void main() {
    float aspect = kfAspect(uTexelSize);
    float asp = max(aspect, 0.0001);

    // ---- parameters (a preset overrides the sliders listed in the README) ----
    float height = uHeight;       float perp = uPerpHeight;   float wWidth = uWaveWidth;
    float speed = uSpeed;         float radius = uRadius;     float inner = uInsideRadius;
    float falloff = uFalloff;     float wave = uWaveform;     float wdist = uWaveDistortion;
    float chaos = uChaosBlend;    float lLevel = uLightLevel; float lFocus = uLightFocus;
    float lAngle = uLightAngle;   vec3 lCol = vec3(uLightColorR, uLightColorG, uLightColorB);    float chroma = uChroma;
    if (uPreset > 0.5) {
        if (uPreset < 1.5) {          // Liquid Pond (= the default look)
            height = 24.0; perp = 6.0; wWidth = 36.0; speed = 1.2; radius = 85.0; inner = 0.0; falloff = 1.35;
            wave = 0.0; wdist = 0.0; chaos = 0.0; lLevel = 65.0; lFocus = 28.0; lAngle = -45.0;
            lCol = vec3(1.0, 1.0, 1.0); chroma = 25.0;
        } else if (uPreset < 2.5) {   // Shockwave Ring
            height = 42.0; perp = 0.0; wWidth = 26.0; speed = 2.0; radius = 75.0; inner = 28.0; falloff = 1.1;
            wave = 2.0; wdist = 35.0; chaos = 5.0; lLevel = 95.0; lFocus = 36.0; lAngle = -35.0;
            lCol = vec3(0.4902, 0.8275, 0.9882); chroma = 65.0;
        } else if (uPreset < 3.5) {   // Whirlpool Twist
            height = 14.0; perp = 48.0; wWidth = 44.0; speed = 1.4; radius = 95.0; inner = 0.0; falloff = 1.2;
            wave = 0.0; wdist = 20.0; chaos = 18.0; lLevel = 70.0; lFocus = 24.0; lAngle = -60.0;
            lCol = vec3(0.8784, 0.9490, 0.9961); chroma = 30.0;
        } else if (uPreset < 4.5) {   // Chrome Mercury
            height = 32.0; perp = 8.0; wWidth = 28.0; speed = 0.9; radius = 90.0; inner = 0.0; falloff = 1.0;
            wave = 2.0; wdist = 45.0; chaos = 8.0; lLevel = 135.0; lFocus = 48.0; lAngle = -40.0;
            lCol = vec3(1.0, 1.0, 1.0); chroma = 15.0;
        } else {                      // Heat Shimmer
            height = 18.0; perp = 16.0; wWidth = 22.0; speed = 1.8; radius = 110.0; inner = 0.0; falloff = 0.8;
            wave = 1.0; wdist = 25.0; chaos = 78.0; lLevel = 35.0; lFocus = 18.0; lAngle = -45.0;
            lCol = vec3(0.9961, 0.9529, 0.7804); chroma = 45.0;
        }
    }

    // ---- geometry in width units, y pointing down like the harness ----
    vec2 center = vec2(uCenterX, uCenterY);
    vec2 pw = vec2(vTex.x - center.x, (center.y - vTex.y) / asp);
    float dist = length(pw);
    float maxDiag = length(vec2(1.0, 1.0 / asp)) * 0.65;
    float outerR = max(12.0 / 640.0, radius * 0.01 * maxDiag);
    float innerR = inner * 0.01 * outerR;
    float waveLen = max(6.0, wWidth) / 640.0;
    float k = 6.2831853 / max(waveLen, 0.0001);
    float phase = speed * 5.1 * max(uTime, 0.0) + uPhase * 0.0174533;
    float wd = clamp(wdist * 0.01, 0.0, 0.9);
    float chaosAmt = clamp(chaos * 0.01, 0.0, 1.0);
    float ampRad = height / 640.0;
    float ampTan = perp / 640.0;

    vec2 dispW = vec2(0.0);
    float slope = 0.0;
    vec2 u = vec2(0.0);
    float env = 0.0;
    if (dist > 0.0016 && dist < outerR && dist > innerR * 0.7) {
        env = pow(max(1.0 - dist / max(outerR, 0.0001), 0.0), falloff);
        if (innerR > 0.0016) {
            float blend = clamp((dist - innerR * 0.7) / max(max(8.0 / 640.0, innerR * 0.35), 0.0001), 0.0, 1.0);
            env *= blend * blend * (3.0 - 2.0 * blend);
        }
        float chaosOff = 0.0;
        if (chaosAmt > 0.005) {
            vec2 np = vec2(vTex.x, (1.0 - vTex.y) / asp) * (640.0 * 0.025 * uChaosScale);
            float n01 = 0.5 + 0.5 * kfNoise2(np + vec2(phase * 0.15, -phase * 0.12), 3.0, 0.0);
            chaosOff = n01 * chaosAmt * 6.5;
        }
        float theta = dist * k - phase + chaosOff;
        vec2 wv = rpWave(theta, wave, wd);
        u = pw / max(dist, 0.0001);
        vec2 t = vec2(-u.y, u.x);
        dispW = u * (wv.x * ampRad * env) + t * (wv.x * ampTan * env);
        slope = wv.y * env * (ampRad * 640.0 * 0.045);
    }

    // width-unit displacement -> UV (y is flipped back to GL up)
    vec2 dispUV = vec2(dispW.x, -dispW.y * asp);
    float co = clamp(chroma * 0.01, 0.0, 1.0) * 0.14;
    vec4 sR = rpFetch(vTex - dispUV * (1.0 + co));
    vec4 sG = rpFetch(vTex - dispUV);
    vec4 sB = rpFetch(vTex - dispUV * (1.0 - co));
    float a = sG.a;
    vec3 rgb = vec3(sR.r / max(sR.a, 0.0001), sG.g / max(sG.a, 0.0001), sB.b / max(sB.a, 0.0001));
    if (sG.a < 0.0001) rgb = vec3(0.0);

    // ---- specular crest lighting (flat-surface baseline subtracted: no hard disc at the gate) ----
    float level = lLevel * 0.01;
    if (level > 0.0001 && abs(slope) > 0.0001) {
        float ang = lAngle * 0.0174533;
        vec3 L = vec3(cos(ang) * 0.72, -sin(ang) * 0.72, 0.69);
        vec3 H = L + vec3(0.0, 0.0, 1.0);
        H = H / max(length(H), 0.0001);
        vec3 N = vec3(-u.x * slope, -u.y * slope, 1.0);
        N = N / max(length(N), 0.0001);
        float focus = max(lFocus, 1.0);
        float nh = max(dot(N, H), 0.0);
        float flatNh = max(H.z, 0.0);
        float spec = max(pow(nh, focus) - pow(flatNh, focus), 0.0) * level * 0.92;
        float gate = (uLightOnTransparent > 0.5) ? 1.0 : smoothstep(0.02, 0.06, a);
        spec *= gate;
        float nl = dot(N, L);
        float shade = 1.0 + clamp((nl - 0.5) * 0.45, -0.22, 0.28);
        float shadeFlat = 1.0 + clamp((L.z - 0.5) * 0.45, -0.22, 0.28);
        rgb *= mix(1.0, shade / max(shadeFlat, 0.0001), clamp(uDepthShading * 0.01, 0.0, 1.0));
        rgb += spec * lCol;
        if (uLightOnTransparent > 0.5) a = max(a, clamp(spec * 0.86, 0.0, 1.0));
    }
    gl_FragColor = vec4(clamp(rgb, 0.0, 1.0) * a, a);
}
