# Simulation report: motionsalt-shakes 2.0.0

Result: **PASSED** (simulator 1.0.0, source 722a5039d096d189)

Resolutions: landscape 384x216, portrait 216x384. Sheets: columns = opaque | transparent | video1; rows = states in order.

| Effect | Passes | Renders | Animated | States (sheet rows, top to bottom) | Failures |
|---|---|---|---|---|---|
| shake_1 | 2 | 132 | yes | default, min, max, stress, half | 0 |
| shake_2 | 2 | 132 | yes | default, min, max, stress, half | 0 |
| shake_3 | 2 | 132 | yes | default, min, max, stress, half | 0 |
| small_shake | 1 | 132 | yes | default, min, max, stress, half | 0 |
| rgb_shake | 1 | 132 | yes | default, min, max, stress, half | 0 |
| small_constent_shake | 1 | 132 | yes | default, min, max, stress, half | 0 |
| build_up_shake | 1 | 132 | yes | default, min, max, stress, half | 0 |
| warp_shake | 1 | 132 | yes | default, min, max, stress, half | 0 |
| turbulent_2 | 1 | 132 | yes | default, min, max, stress, half | 0 |
| xenoz_style_turb | 1 | 132 | yes | default, min, max, stress, half | 0 |
| trurb_shake | 1 | 132 | yes | default, min, max, stress, half | 0 |

## Warnings
- shake_1: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- rgb_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- build_up_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- xenoz_style_turb: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)
- trurb_shake: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)

## Missing approved references
- shake_1_landscape.png
- shake_1_portrait.png
- shake_2_landscape.png
- shake_2_portrait.png
- shake_3_landscape.png
- shake_3_portrait.png
- small_shake_landscape.png
- small_shake_portrait.png
- rgb_shake_landscape.png
- rgb_shake_portrait.png
- small_constent_shake_landscape.png
- small_constent_shake_portrait.png
- build_up_shake_landscape.png
- build_up_shake_portrait.png
- warp_shake_landscape.png
- warp_shake_portrait.png
- turbulent_2_landscape.png
- turbulent_2_portrait.png
- xenoz_style_turb_landscape.png
- xenoz_style_turb_portrait.png
- trurb_shake_landscape.png
- trurb_shake_portrait.png

What the simulator cannot verify: see docs/SIMULATOR_LIMITS.md.
