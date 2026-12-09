# Simulation report: motionsalt-stylize 2.1.0

Result: **PASSED** (simulator 1.0.0, source b89f2436b6de3464)

Resolutions: landscape 384x216, portrait 216x384. Sheets: columns = opaque | transparent | video1; rows = states in order.

| Effect | Passes | Renders | Animated | States (sheet rows, top to bottom) | Failures |
|---|---|---|---|---|---|
| ms_lowjpeg | 1 | 92 | yes | default, min, max | 0 |
| ms_crimsonfx | 6 | 252 | yes | default, min, max, pre_ae, pre_fresh, pre_melt, pre_clot, t1, nodrip, dense, light | 0 |

## Warnings
- ms_lowjpeg: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)

What the simulator cannot verify: see docs/SIMULATOR_LIMITS.md.
