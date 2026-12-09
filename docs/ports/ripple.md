# Port spec: Ripple (BCC Ripple Studio)  ->  effect `MS_bcc_ripple`, pack MOTIONSALT Distortion

Source: `BorisFX_BCC_Ripple_Studio.html` (fuller, base) merged with
`BorisFX_BCC_Ripple_Studio_please_make_distortion_defaults_0_.html`. CPU Canvas-2D harness, ported to one GLSL pass.

## Merge log (fuller vs second file)
| item | decision |
|---|---|
| Base controls, ranges, defaults (Perp 6, Width 36, Falloff 1.35, Perp range -60..60, Width 10..120) | fuller file |
| Waveforms Sine / Triangle / Sharp Crest / **Stepped Glitch**, Edge handling (Transparent/Mirror/Clamp), timeline | only in fuller file, kept |
| **Speed range -3..3** (negative reverses the wave) | only in second file, kept (fuller was 0..4) |
| Preset values and names (Liquid Pond, Shockwave Ring, Whirlpool Twist, Chrome Mercury, Heat Shimmer) incl. per-preset light colour | second file (the prompt's names). Liquid Pond = the effect defaults (fuller values) so default preset == default look |
| Wave trough shading (`shade`) | only in second file -> exposed as `Depth Shading` 0..100, default 0 (fuller file has none) |
| Highlight alpha boost (`a = max(a, spec*220)`) | only in second file -> BOOL `Highlight Transparent Areas`, default off |
| Hollow-ring envelope of the second file | NOT merged: it is another implementation of Inside Radius. Fuller semantics kept (inside fade-in at 0.7..1.35 x inner radius). Shockwave Ring preset uses the second file's numbers under the fuller envelope |
| Interactive drop pulses, Gizmo/Point HUD, render quality, text/shape/grid/image sources, timeline UI | harness only, dropped |

## Controls (id, range, default)
Preset (choice, Custom). Center X/Y 0..1 (0.5). Height -80..80 (24). Perpendicular Height -60..60 (6).
Wave Width 10..120 (36). Speed -3..3 (1.2). Phase Offset deg -360..360 (0). Radius 15..150 (85). Inside Radius 0..90 (0).
Falloff 0.2..3.5 (1.35). Waveform (Sine, Triangle, Sharp Crest, Stepped Glitch). **Wave Distortion 0..90 (0)**.
**Chaos Blend 0..100 (0)**. Chaos Scale 0.3..3 (1.0). Light Level 0..150 (65). Light Focus 4..80 (28). Light Angle -180..180 (-45).
Light Color (#FFFFFF). Chroma 0..100 (25). Depth Shading 0..100 (0). Highlight Transparent Areas (off). Edge Handling (Transparent).

## Algorithm
Distances are in frame-width units (harness width 640 px -> 1.0), so it is resolution independent.
`outerR = Radius% * 0.65 * hypot(1, H/W)`, `innerR = Inside% * outerR`.
Envelope `env = (1 - d/outerR)^Falloff`, times smoothstep fade-in between 0.7*innerR and +0.35*innerR when Inside Radius > 0.
`theta = d*2pi/waveLen - phase + chaos`; chaos = value noise(0..1) * Chaos% * 6.5 rad (noise drifts with phase).
Waveform value + slope, with Wave Distortion `theta + dist*0.45*sin(theta)`.
Displacement = radial `u * wave*Height*env` + tangential `t * wave*Perp*env`; sample at `uv - disp` per channel (R/B scaled by `1 +- Chroma*0.14`).
Specular: normal `(-u*slope, 1)`, Blinn half-vector with light `(cos a*0.72, sin a*0.72, 0.69)`, `pow(n.h, Focus) * Level * 0.92`, tinted by Light Color.
Time: `phase = Speed * 5.1 rad/s * uTime + PhaseOffset` (5.1 = harness 0.085 rad/frame at 60 fps). Frame-rate independent.
Preset choice (not Custom) overrides: Height, Perp, Width, Speed, Radius, Inside, Falloff, Waveform, Distortion, Chaos, Light Level/Focus/Angle/Color, Chroma.
Center, Chaos Scale, Phase Offset, Depth Shading, Highlight, Edge Handling always stay user controlled.

## Defaults confirmation (owner request)
Wave Distortion = 0 and Chaos Blend = 0 in `effect.json` defaults (unit test `tests/test_ports_defaults.py`) and in Liquid Pond.
With both at 0 the shader skips the chaos noise (`chaosAmt <= 0.005`) and the distortion term is `0`, so the default is a pure sine ripple.
Other presets keep their own values. Slider ranges unchanged.

## Differences from the harness
- Flat-surface specular baseline is subtracted (harness adds a faint constant glow inside a hard circle where `|slope| > 0.002`). Intentional.
- Harness slope scale used the sim resolution; here it is resolution independent.
- Wave noise is the repo's sine-free hash noise, not the harness's random permutation table (the harness field changes every page load anyway).
- `centerY` follows Keyflaw's UV (0 = bottom, assumed, see SIMULATOR_LIMITS), harness y was top-down; default 0.5 is identical.
