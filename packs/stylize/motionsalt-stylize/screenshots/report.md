# Simulation report: motionsalt-stylize 1.0.0

Result: **PASSED** (simulator 1.0.0, source 64b613fbea14832f)

Resolutions: landscape 384x216, portrait 216x384. Sheets: columns = opaque | transparent | video1; rows = states in order.

| Effect | Passes | Renders | Animated | States (sheet rows, top to bottom) | Failures |
|---|---|---|---|---|---|
| MS_lowjpeg | 1 | 92 | yes | default, min, max | 0 |

## Warnings
- MS_lowjpeg: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)

What the simulator cannot verify: see docs/SIMULATOR_LIMITS.md.
