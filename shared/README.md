# shared/ - reusable GLSL snippets

Keyflaw shaders have no `#include`. This repo adds a **build-time** include: put a line on its own

    //@include shared/hash.glsl

in a `.frag` / `.glsl` file under a pack's `source/`. `tools/kf.py` expands it (inline, before validation,
linting, simulation and packing), so the shipped file is self-contained. Includes may not be nested more
than 3 deep. Shared files contain **only functions/constants**: no `precision`, no `uniform`, no `varying`,
no `main`.

| file | provides |
|---|---|
| `hash.glsl` | `kfHash11/12/21/22` sine-free hashes (portable noise) |
| `wrap.glsl` | `kfMirror(vec2)` mirror wrap, `kfAspect(vec2 texel)` |
| `premul.glsl` | `kfUnpremul(vec4)`, `kfPremul(vec3, float)` |

Every helper is prefixed `kf` so it cannot collide with names Keyflaw injects. Add new snippets here when
a second pack needs the same code; keep each file small and independent.

## Shake primitives (`shake.glsl`)

Include with `//@include shared/shake.glsl` after the precision block. It already brings in `hash.glsl`, `wrap.glsl`, and `premul.glsl`; do not also include those separately in the same shader.

- `kfTimeNoise(tick, seed)` interpolates signed deterministic hash values; `kfWiggle(seconds, hz, seed, detail)` blends the base noise with two faster octaves. Use finite, modest frequencies, seeds and times. Frequency 0 freezes the offset, not a reset to identity; seed wraps every 127 units and each octave wraps at 2048 ticks.
- `kfEaseWindow(progress, easeIn, easeOut)` shapes the beginning and end of a normalized interval. Zero width disables that side; overlapping ramps multiply.
- `kfDisplace(uv, center, shift, zoom, radians, aspect)` maps output UV to source UV using a center, frame-height-relative translation, zoom and aspect-correct rotation. Clamp or wrap the result before sampling.
- `kfEdgeSample(image, uv, mode)` selects Mirror (0), Tile (1), Clamp (2), or transparent outside the source (3). Mode 3 is safe in a padded mesh but cannot create one. For real expansion, use the `.kfpack` metadata when supported and test the phone's padding UVs.
- `kfRgbSample(image, uv, red, green, blue, edge)` samples UV offsets by channel and uses the green sample's alpha (so the split follows its silhouette).
- `kfSegmentBlur(image, begin, end, edge, samples)` averages 1–8 premultiplied samples along a line. Center the line on the current UV for directional blur or aim an end toward the center for radial blur; this is not temporal sampling of video.

The test fixture compiles and renders these helpers in headless WebGL. That verifies the primitives, not an After Effects preset match or phone compatibility.
