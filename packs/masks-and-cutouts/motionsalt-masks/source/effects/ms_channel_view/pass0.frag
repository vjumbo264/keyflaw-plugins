#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
varying vec2 vTex;
uniform float uView;
uniform float uTint;

// View: 0 Normal, 1 Red, 2 Green, 3 Blue, 4 Alpha, 5 Grid (four quadrants: red, green, blue, alpha).
// Grid always tints each quadrant so you can tell the channels apart; alpha is shown white-on-black.
vec3 cvChannel(vec3 rgb, float a, float mode, float tint) {
    if (mode < 1.5) {
        return (tint > 0.5) ? vec3(rgb.r, 0.0, 0.0) : vec3(rgb.r);
    }
    if (mode < 2.5) {
        return (tint > 0.5) ? vec3(0.0, rgb.g, 0.0) : vec3(rgb.g);
    }
    if (mode < 3.5) {
        return (tint > 0.5) ? vec3(0.0, 0.0, rgb.b) : vec3(rgb.b);
    }
    return vec3(a);
}

void main() {
    if (uView > 4.5) {
        vec2 q = vec2(step(0.5, vTex.x), step(0.5, vTex.y));
        vec4 s = texture2D(uTexture, clamp(fract(vTex * 2.0), 0.0, 1.0));
        vec3 c = s.rgb / max(s.a, 0.0001);
        float idx = q.x + 2.0 * q.y;               // 0..3, one per quadrant
        float mode = 1.0 + idx;                     // red, green, blue, alpha
        vec3 o = cvChannel(c, s.a, mode, 1.0);
        gl_FragColor = vec4(o, 1.0);
        return;
    }
    vec4 base = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    vec3 rgb = base.rgb / max(base.a, 0.0001);
    if (uView < 0.5) {
        gl_FragColor = vec4(rgb * base.a, base.a);
        return;
    }
    if (uView > 3.5) {
        gl_FragColor = vec4(vec3(base.a), 1.0);
        return;
    }
    vec3 o = cvChannel(rgb, base.a, uView, uTint);
    gl_FragColor = vec4(o * base.a, base.a);
}
