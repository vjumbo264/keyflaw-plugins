# Simulation report: motionsalt-distortion 1.0.0

Result: **PASSED** (simulator 1.0.0, source 9e25e3c3ee8d5687)

Resolutions: landscape 384x216, portrait 216x384. Sheets: columns = opaque | transparent | video1; rows = states in order.

| Effect | Passes | Renders | Animated | States (sheet rows, top to bottom) | Failures |
|---|---|---|---|---|---|
| MS_optics | 1 | 60 | no | default, min, max | 0 |
| MS_squeeze | 1 | 60 | no | default, min, max | 0 |
| MS_pinch_bulge | 1 | 60 | no | default, min, max | 0 |
| MS_bcc_ripple | 1 | 352 | yes | default, min, max, pre_pond, pre_shock, pre_whirl, pre_chrome, pre_heat, wave_tri, wave_sharp, wave_step, edge_mirror, edge_clamp, ring, transp_light, depth | 0 |
| MS_shatter_3d | 1 | 512 | yes | default, min, max, f0, f60, f120, f240, pre_jigsaw, pre_glass, pre_bricks, pre_zerog, pre_hex, pat_tri, detailed, force_corner, extreme, e6, e12, e20, e35, e12_glass, e12_hex, e12_brick, e12_tri | 0 |

## Warnings
- MS_shatter_3d: uses uTime but the animation does not change over 2s in state 'max' (speed param 0, or uTime unused?)

What the simulator cannot verify: see docs/SIMULATOR_LIMITS.md.
