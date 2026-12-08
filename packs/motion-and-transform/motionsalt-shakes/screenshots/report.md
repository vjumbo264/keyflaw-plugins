# Simulation report: motionsalt-shakes 2.1.0

Result: **PASSED** (simulator 1.0.0, source c75e693a3f7d1e10)

Resolutions: landscape 384x216, portrait 216x384. Sheets: columns = opaque | transparent | video1; rows = states in order.

| Effect | Passes | Renders | Animated | States (sheet rows, top to bottom) | Failures |
|---|---|---|---|---|---|
| shake_1 | 2 | 232 | yes | default, min, max, stress, half, hit-active, mb-strong, mb-off, short-1s, never-settles | 0 |
| shake_2 | 2 | 232 | yes | default, min, max, stress, half, hit-active, mb-strong, mb-off, short-1s, never-settles | 0 |
| shake_3 | 2 | 232 | yes | default, min, max, stress, half, hit-active, mb-strong, mb-off, short-1s, never-settles | 0 |
| small_shake | 1 | 212 | yes | default, min, max, stress, half, mb-strong, mb-off, short-1s, never-settles | 0 |
| rgb_shake | 1 | 232 | yes | default, min, max, stress, half, hit-active, mb-strong, mb-off, short-1s, never-settles | 0 |
| small_constent_shake | 1 | 212 | yes | default, min, max, stress, half, mb-strong, mb-off, short-1s, never-settles | 0 |
| build_up_shake | 1 | 232 | yes | default, min, max, stress, half, hit-active, mb-strong, mb-off, short-1s, never-settles | 0 |
| warp_shake | 1 | 212 | yes | default, min, max, stress, half, mb-strong, mb-off, short-1s, never-settles | 0 |
| turbulent_2 | 1 | 212 | yes | default, min, max, stress, half, mb-strong, mb-off, short-1s, never-settles | 0 |
| xenoz_style_turb | 1 | 232 | yes | default, min, max, stress, half, hit-active, mb-strong, mb-off, short-1s, never-settles | 0 |
| trurb_shake | 1 | 232 | yes | default, min, max, stress, half, hit-active, mb-strong, mb-off, short-1s, never-settles | 0 |

## Warnings
- shake_1: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- small_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- rgb_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- small_constent_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- build_up_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- warp_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- turbulent_2: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- xenoz_style_turb: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- trurb_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)

What the simulator cannot verify: see docs/SIMULATOR_LIMITS.md.
