# Port spec: Clarity, Structure, Unsharp Mask

Source: `Clarity__Structure___AE_Unsharp_Mask_Studio.html` (two uploaded copies are byte-identical, md5 053b9e46...). Real WebGL2 GLSL, the only harness that already had shaders.

## Controls (harness = port)
| Effect | Key | Range | Default |
|---|---|---|---|
| Clarity | `clarity` | -100..100 | 0 (identity) |
| Structure | `structure` | -100..100 | 0 (identity) |
| Unsharp Mask | `amount` (%) | 0..500 | 50 |
| | `radius` (px, Gaussian sigma) | 0.1..100 | 1.0 |
| | `threshold` (levels) | 0..255 | 0 |
No presets exist in the harness. Harness-only controls dropped: hold original, split compare, zoom/pan, image upload.

## Algorithm (plain words)
- Both Clarity and Structure work on gamma-2.2 "perceptual" luminance (`sqrt` of linear luma). Two edge-preserving (bilateral) bases are built with a golden-angle disc of 32 taps rotated per pixel by interleaved gradient noise: a FINE base (radius 4.5 px) and a COARSE base (radius 32 px), weights = spatial Gaussian x range Gaussian (sigma 0.14 fine, 0.25 coarse).
- Structure band = centre - fineBase, soft-knee `b/(1+3|b|)`, gain 1.75.
- Clarity band = fineBase - coarseBase, soft-knee `b/(1+1.8|b|)`, gain 1.5 times a midtone bell weight (protects shadows and highlights).
- New luma is applied by scaling linear RGB by newLum/oldLum; alpha is kept.
- Unsharp Mask (After Effects model): per channel `diff = base - gaussianBlur(base)`, soft threshold `sign(d)*max(|d|-T,0)` with `T = threshold/255`, `out = base + amount/100 * diff`.

## Differences from the harness (and why)
1. **Frame-relative radii.** Harness radii are screen pixels. Clarity/Structure radii are stored as fractions of frame height (4.5/1080 and 32/1080) so the look matches on any resolution. Unsharp Mask radius stays in real pixels (`uTexelSize`), because the AE model is defined in pixels.
2. **Single pass, strided Gaussian for Unsharp.** The harness blurs with two separable passes (up to 300 taps) and composites with the untouched original. A `.kfpack` has no documented way for a later pass to read the original (SKILL.md 0.1), so multi-pass was rejected. Instead one pass uses a 7x7 Gaussian-weighted grid: spacing `max(1 px, sigma/1.4)`, jittered per pixel once spacing exceeds 1 px. Exact for sigma <= 1.4 px (default 1.0); a stochastic approximation above that (49 fetches at any radius, so phone cost is constant). Residual noise grows with radius x amount.
3. **Alpha.** Taps are weighted by alpha and colours are un/pre-multiplied, so transparent subjects get no dark fringe; alpha is never changed. At opaque frames this equals the harness.
4. **Clarity vs Structure as separate effects.** Structure uses only the fine base. Stacking both effects sequentially is close to, but not identical to, the harness (which computes both bands from the original in one pass).
5. 32 taps kept for both bilateral loops (same as harness); full-res cost is about 64 fetches (Clarity), 32 (Structure), 49 (Unsharp) per pixel.
