# Port spec: CrimsonFX (CrimsonFX Studio v4.0) -> `ms_crimsonfx`, pack MOTIONSALT Stylize

Source: `CrimsonFX - After Effects Bloody Text & Shape Studio.html` (Canvas-2D CPU harness: matte -> box blur -> choke/dome -> normals -> shading).

## Controls (id, range, default)
Preset (Custom, AE Original (CC Glass), Fresh Arterial, Heavy Melt, Dark Coagulated). Drip Density 0..100 (60). Gravity 0.2..2.8 (1.0).
Drip Length 15..100 (70). Viscosity 1.2..7.5 (2.6). Choke 6..16 (11). Gloss 0.2..3.0 (1.65). Blood Core colour (#380000), Blood Rim colour (#D60A0A).
Added (not sliders in the harness): Drip Speed 0..3 (1.0, time scale), Seed 0..100, Light Angle (62 deg = harness key light), Light Height (0.68), Flip Vertical (orientation safety).
Presets (baked values): AE Original 60/1.0/72/2.6/11/1.65 #380000/#D60A0A; Fresh Arterial 75/1.4/85/3.0/10.5/2.1 #520000/#F01E2C; Heavy Melt 90/1.8/100/4.5/9.5/1.5 #330000/#B80404; Dark Coagulated 40/0.6/50/3.2/10.5/1.25 #1C0002/#780000.
Dropped (harness only): font, text, text scale, tracking, shape picker + scale, brush, Bleed Surge button, background plate, PNG export, pointer-driven light and click-to-add drips.

## Algorithm (plain words)
1. Matte = layer alpha, plus hanging drips, falling droplets and small pooling bumps on bottom edges.
2. Matte -> separable box blur radius round(Viscosity) (max 8) -> threshold `clamp(Choke/24, 0.22, 0.62)` -> dome `norm^0.55` -> second box blur radius 2 = height field.
3. Normals from height gradient (x4.6) + small sine/cosine ripple, Fresnel `(1-nz)^1.65`, diffuse wrap, edge mix between core and rim colour, Blinn-Phong spec (power 38, gain Gloss*1.45) plus a faint secondary glint, alpha `min(1, h*4.5)`.
Distances are harness pixels of a 380 px tall frame, so everything scales with frame height (resolution independent).

## Time (stateless closed form)
Harness drips are stateful particles at 60 fps. Port: per lane (one per x-cell, jittered) the cycle `[delay][grow][recoil]` is a function of `f = uTime*60*DripSpeed`: the neck stretches linearly to the break length, the bulb swells, a droplet is released and falls with speed `0.85g + 0.055g per frame` capped at `5.2g`, shrinking by 0.93 per frame after its max fall; the drip recoils to 0.42 of its length. Free micro droplets use a second lane set with the same fall law.

## What cannot be reproduced exactly (approximation used)
- Drip count: harness picks 8..50 drips evenly among edge points in x-then-y order; port places one lane per x-cell (cell width 544/(density*0.42+8) harness px) and the lane only exists where a bottom edge is found by scanning up the lane column (36 taps + 5-step refinement).
- Per-cycle random lengths: the harness re-rolls lengths each drip; port keeps per-lane constants (lane hash) so each lane repeats a fixed cycle.
- Stretch uses a linear average speed instead of the bulb-dependent weight.
- Pooling bumps are a continuous downward dilation of bottom edges instead of discrete circles at some spawn points.
- Click-spawned drips, pointer-driven light and the Bleed Surge burst do not exist.
- The result is limited to the layer's frame (no `expandBounds` in .kfplug).
- 6 passes: half-size float height field, full-size shading; one scan loop is 36 taps only for pixels within 8 px of a lane.
