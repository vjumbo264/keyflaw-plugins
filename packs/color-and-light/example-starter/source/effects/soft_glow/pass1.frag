#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

// Pass 1 (full size): original + blurred highlights from pass 0 (uPrev), added in premultiplied space.
uniform sampler2D uOriginal;
uniform sampler2D uPrev;
varying vec2 vTex;

uniform float uAmount;

void main() {
    vec4 base = texture2D(uOriginal, clamp(vTex, 0.0, 1.0));
    vec4 glow = texture2D(uPrev, clamp(vTex, 0.0, 1.0));
    float k = clamp(uAmount, 0.0, 1.0) * 1.5;
    float a = clamp(base.a + glow.a * k, 0.0, 1.0);
    vec3 rgb = min(base.rgb + glow.rgb * k, vec3(a));       // stays premultiplied (rgb <= alpha)
    gl_FragColor = vec4(rgb, a);
}
