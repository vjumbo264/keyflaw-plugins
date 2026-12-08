# Simulation report: motionsalt-shakes 2.0.0

Result: **PASSED** (simulator 1.0.0, source ee2d2c25f0baf45a)

Resolutions: landscape 384x216, portrait 216x384. Sheets: columns = opaque | transparent | video1; rows = states in order.

| Effect | Passes | Renders | Animated | States (sheet rows, top to bottom) | Failures |
|---|---|---|---|---|---|
| shake_1 | 2 | 152 | yes | default, min, max, stress, half, hit-active | 0 |
| shake_2 | 2 | 152 | yes | default, min, max, stress, half, hit-active | 0 |
| shake_3 | 2 | 152 | yes | default, min, max, stress, half, hit-active | 0 |
| small_shake | 1 | 132 | yes | default, min, max, stress, half | 0 |
| rgb_shake | 1 | 152 | yes | default, min, max, stress, half, hit-active | 0 |
| small_constent_shake | 1 | 132 | yes | default, min, max, stress, half | 0 |
| build_up_shake | 1 | 152 | yes | default, min, max, stress, half, hit-active | 0 |
| warp_shake | 1 | 132 | yes | default, min, max, stress, half | 0 |
| turbulent_2 | 1 | 132 | yes | default, min, max, stress, half | 0 |
| xenoz_style_turb | 1 | 152 | yes | default, min, max, stress, half, hit-active | 0 |
| trurb_shake | 1 | 152 | yes | default, min, max, stress, half, hit-active | 0 |

## Warnings
- shake_1: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- rgb_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- build_up_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- xenoz_style_turb: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- trurb_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)

What the simulator cannot verify: see docs/SIMULATOR_LIMITS.md.
