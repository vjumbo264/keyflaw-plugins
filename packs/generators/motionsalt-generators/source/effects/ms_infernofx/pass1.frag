#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vTex;
uniform sampler2D uTexture;
uniform vec2 uSrcTexelSize;
//@include shared/infernofx.glsl
void main() {
    fireLoad();
    float span = (10.0 + 5.0 * fWind) / 290.0;
    vec2 stepX = vec2(span * uSrcTexelSize.x / max(uSrcTexelSize.y, 1e-5) * 0.25, 0.0);
    float h = 0.0;
    for (int i = -4; i <= 4; i++) {
        vec2 pt = vTex + stepX * float(i);
        h += (5.0 - abs(float(i))) * texture2D(uTexture, clamp(pt, 0.0, 1.0)).r;
    }
    gl_FragColor = vec4(h / 25.0, 0.0, 0.0, 1.0);
}
