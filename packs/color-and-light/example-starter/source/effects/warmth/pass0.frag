#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

//@include shared/premul.glsl

uniform sampler2D uTexture;
varying vec2 vTex;

uniform float uAmount;
uniform float uWarmth;

void main() {
    vec4 c = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    vec3 rgb = kfUnpremul(c);
    vec3 warm = rgb * vec3(1.0 + 0.25 * uWarmth, 1.0, 1.0 - 0.25 * uWarmth);
    rgb = mix(rgb, warm, clamp(uAmount, 0.0, 1.0));
    gl_FragColor = kfPremul(rgb, c.a);
}
