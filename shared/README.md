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
| `noise2.glsl` | `kfNoise2(p, seed, smoother)`, `kfFbm2(...)` sine-free value noise (needs `hash.glsl`) |

Every helper is prefixed `kf` so it cannot collide with names Keyflaw injects. Add new snippets here when
a second pack needs the same code; keep each file small and independent.
