#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vTex;
uniform sampler2D uTexture;
uniform sampler2D uPrev;
uniform sampler2D uInput;
uniform float uAmount;
//@include shared/infernofx.glsl
//@include shared/inferno-palette.glsl
void main() {
    if (uAmount <= 0.0) { gl_FragColor = texture2D(uInput, clamp(vTex, 0.0, 1.0)); return; }
    fireLoad();
    vec2 heatSpark = texture2D(uPrev, clamp(vTex, 0.0, 1.0)).rg;
    float cloud = texture2D(uTexture, clamp(vTex, 0.0, 1.0)).r;
    float temp = clamp(max(heatSpark.r, min(0.46, cloud * fWind * 0.42)), 0.0, 1.0);
    vec4 col = firePalette(temp, fPalette);
    vec4 e = firePalette(0.70 + 0.30 * heatSpark.g, fPalette);
    vec4 fire = vec4(col.rgb * col.a, col.a);
    fire = mix(fire, vec4(e.rgb, 1.0), heatSpark.g);
    if (uAmount < 1.0) fire = mix(texture2D(uInput, clamp(vTex, 0.0, 1.0)), fire, uAmount);
    gl_FragColor = fire;
}
