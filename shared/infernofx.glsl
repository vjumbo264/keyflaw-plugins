// InfernoFX Studio controls. Presets override the seven appearance controls only.
uniform float uPreset;
uniform float uFlameHeight;
uniform float uTurbulence;
uniform float uWind;
uniform float uDistortion;
uniform float uCoreVisibility;
uniform float uEmbers;
uniform float uPalette;
uniform float uQuality;
uniform float uTime;
uniform float uSpeed;
uniform float uSeed;
uniform float uFlipY;
float fHeight, fTurb, fWind, fDistort, fCore, fEmbers, fPalette, fTime;
void fireLoad() {
    fHeight = uFlameHeight * 0.01; fTurb = uTurbulence; fWind = uWind;
    fDistort = uDistortion * 0.01; fCore = uCoreVisibility * 0.01; fEmbers = uEmbers * 0.01;
    fPalette = uPalette;
    if (uPreset > 3.5) {
        fHeight=0.68; fTurb=1.65; fWind=1.4; fDistort=0.62; fCore=0.80; fEmbers=0.65; fPalette=2.0;
    } else if (uPreset > 2.5) {
        fHeight=0.58; fTurb=1.30; fWind=1.1; fDistort=0.35; fCore=0.88; fEmbers=0.40; fPalette=1.0;
    } else if (uPreset > 1.5) {
        fHeight=0.82; fTurb=1.95; fWind=1.8; fDistort=0.78; fCore=0.70; fEmbers=0.80; fPalette=0.0;
    } else if (uPreset > 0.5) {
        fHeight=0.55; fTurb=1.45; fWind=1.2; fDistort=0.45; fCore=0.85; fEmbers=0.45; fPalette=0.0;
    }
    fTime = max(uTime, 0.0) * uSpeed * 2.52;
}
