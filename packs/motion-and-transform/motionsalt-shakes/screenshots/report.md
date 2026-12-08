# Simulation report: motionsalt-shakes 1.0.0

Result: **PASSED** (simulator 1.0.0, source 44aa80437f6f75ca)

Resolutions: landscape 384x216, portrait 216x384. Sheets: columns = opaque | transparent | video1; rows = states in order.

| Effect | Passes | Renders | Animated | States (sheet rows, top to bottom) | Failures |
|---|---|---|---|---|---|
| ms_shake | 1 | 172 | yes | default, min, max, newInstance, thumbnail, preset-shake_1, preset-small_shake | 0 |
| ms_twitch | 1 | 252 | yes | default, min, max, newInstance, thumbnail, preset-shake_1_twitch, preset-shake_2_twitch, preset-shake_3_twitch, preset-rgb_shake, preset-small_constant, preset-build_up | 0 |
| ms_dissolve_shake | 1 | 172 | yes | default, min, max, newInstance, thumbnail, preset-shake_2, preset-shake_3 | 0 |
| ms_turbulent_shake | 1 | 192 | yes | default, min, max, newInstance, thumbnail, preset-turbulent_2, preset-xenoz_style, preset-trurb_shake | 0 |
| ms_warp_shake | 1 | 152 | yes | default, min, max, newInstance, thumbnail, preset-warp_shake | 0 |

## Warnings
- ms_turbulent_shake: uses uTime but the animation does not change over 2s in state 'newInstance' (speed param 0, or uTime unused?)

## Missing approved references
- ms_shake_landscape.png
- ms_shake_portrait.png
- ms_twitch_landscape.png
- ms_twitch_portrait.png
- ms_dissolve_shake_landscape.png
- ms_dissolve_shake_portrait.png
- ms_turbulent_shake_landscape.png
- ms_turbulent_shake_portrait.png
- ms_warp_shake_landscape.png
- ms_warp_shake_portrait.png

What the simulator cannot verify: see docs/SIMULATOR_LIMITS.md.
