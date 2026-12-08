# Simulator limits and assumptions

The simulator (`tools/sim/run.js`, headless-gl on Mesa software GL under xvfb) renders a pack's shaders on generated
images. It proves a shader **compiles in strict GLSL ES 1.00, produces finite non-blank output, and does not
regress against an approved render**. It does **not** prove an effect works or looks right inside Keyflaw.
"passed simulation" never means "confirmed on phone". Each item below is an assumption, a gap, or both.

## What Keyflaw behaviour is assumed (UNVERIFIED unless noted)
| # | Assumption in the simulator | Risk if wrong |
|---|---|---|
| A1 | Texture coordinate convention is OpenGL's: `vTex.y = 0` is the **bottom** of the image; `vLayerUv == vTex` (the layer fills the target). | Effects with a direction (top/bottom gradients, falling rain, scan lines) may be flipped on the phone. Prefer symmetric tests or confirm on phone. |
| A2 | `uTexture` in pass N is the output of pass N-1 (pass 0 = effect input), `uInput` = input of this effect, `uOriginal` = same image (the effect is the only one on the layer), `uPrev` = output of `prevPass` (a transparent black 1x1 texture if `prevPass` is missing). (Documented in SKILL.md P4/P5.) | Stacked effects on a real layer change `uInput` vs `uOriginal`; the simulator never tests stacking. |
| A3 | Intermediate targets are 8-bit RGBA (`floatTarget: true` -> 32-bit float), bilinear filtering, clamp-to-edge. A **second, all-float** render is used only for NaN/Inf detection. | Keyflaw may use other formats/filters; banding or precision issues can differ. |
| A4 | Pass target size = `round(render size x scale)`; `uTexelSize` = 1/target size, `uSrcTexelSize` = 1/effect input size. A last pass with `scale != 1` is upsampled bilinearly and warned. | Real sizes/rounding may differ by a pixel. |
| A5 | `requiredParam` + `requiredMinimum`: the pass is skipped while the param is below the minimum (default: skipped when param < 1e-6) and its output is **a copy of its `uTexture`**. | Keyflaw may output transparent/black for a skipped pass; shaders that read `uPrev` must be correct for either (multiply by the same param, as example-starter does). |
| A6 | `compOctaves` (pyramid pass) is **not emulated**: run as a normal pass with `uPyramidScale = 1`; a warning is recorded. | Pyramid effects are untested. |
| A7 | `uTime` = `stillTime` (0.5 s) for stills, `stillTime + k/30 s` for video frame k, `0..layerDuration` over 16 frames for the GIF; `uLayerDuration` from `test.json` (2.0 s). | Real timing/looping behaviour unknown. |
| A8 | Uniforms: every param is a `float` (kfpack COLOR = `vec3` from `#RRGGBB`). Unknown `u...` uniforms are 0. | As documented in SKILL.md. |
| A9 | No `precision` statement is injected; the lint requires the standard header and a missing one is a compile error here. | Keyflaw may inject one; the header is harmless either way (D-precision decision in FINDINGS). |
| A10 | `.kfpack` multi-pass (`passes: [files]`) uses the same data flow as `.kfplug` (the kfpack docs leave it UNVERIFIED). | kfpack multi-pass is lower confidence. `expandBounds` and `usesNativeMotionBlur` are **not emulated** (no padded mesh, no shutter). |
| A11 | Premultiplied alpha in and out. Output with rgb > alpha only produces a warning. | Keyflaw's compositor may brighten or clip such pixels. |

## What the simulator cannot verify at all
- That the pack **imports** in the app (the validator checks the documented rules; the app's install sheet is the real judge). Max shader cost: Keyflaw test-renders at 1080x1920 and refuses >500 ms; software GL cannot time that, so the loop-count lint is the only guard.
- Real GPU differences: precision (`mediump` fallbacks), driver compilers, derivative/`for` unrolling quirks, `highp` availability on the phone. Mesa is a different compiler than Adreno/Mali; code that is NaN-free here can still misbehave there, and vice versa.
- Real footage: test images are synthetic (smooth hue field, checker, circles, ramp; a soft-edged transparent subject; noisy moving shapes). Fine detail, noise grain, HDR, skin tones in video, and large motion are not covered.
- Aesthetics. The checks catch crashes, NaN and blanks; a human (or Victor on the phone) judges the look.
- Keyframing, motion blur sampling, effect stacking, layer transforms/masks, backdrop inputs (`uEffectBackdrop` etc., reserved), `points`/`colors` UI behaviour.
- Cross-environment determinism: reference renders are made on the GitHub Actions runner; another Mesa version can differ slightly, hence the tolerance (`mean` 2.0, `fraction` 0.5%). Raise it in `test.json` for noisy effects rather than disabling checks.

## Check semantics (so results are interpreted correctly)
- `nan-inf`: any non-finite value in the all-float render of any state/image/resolution/GIF frame. 8-bit renders cannot show NaN reliably, hence the second render.
- `blank-output`: output max alpha == 0 or max colour == 0 in the 8-bit render. A legitimately blank state (e.g. brightness at minimum) must be listed in `allowBlank`.
- `reference-mismatch`: contact sheet vs approved sheet; also fires when the sheet size changes (a state/param was added) - re-approve after reviewing.
- Premultiplied check, animation-static check and pass-setting notes are warnings only.

## MOTIONSALT Shakes: additional checks needed

The shared-motion test exercises a synthetic fixture, not a conversion of the `.ffx` presets. The simulator can compare generated images and catch compile errors, nonfinite values and blank output; it cannot validate After Effects match names, animation curves, proprietary random sequences or visual parity. A spatial blur or a shader shutter integration reuses the current video texture; this is not proof of Keyflaw's native temporal blur or that preview matches export. Neither expanded geometry nor native shutter timing is certified by these tests. Verify layer sizes, preview and export, installation/literal loop handling, and performance on the actual phone separately.

## Shakes round additions
- The simulator renders stills and a few synthetic frames: it cannot judge real shake feel, phone GPU speed, preview vs export differences, or true shutter motion blur (blur here is a capped spatial approximation).
- Dissolve Shake's second input clip cannot be provided; only the single-input approximation is tested.
- Wiggle-style randomness is checked for non-blank, non-NaN output, not for similarity to Sapphire/Continuum RNG.
