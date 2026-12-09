# MOTIONSALT Stylize

Format: `.kfplug` (plugin api 1). Effects: **Low JPEG Quality** (moved unchanged from the old Motion Salt FX pack) and **CrimsonFX** (new).

## CrimsonFX (`ms_crimsonfx`)
Glossy liquid-blood glass look built from the layer's own alpha (text, shapes, masks): the alpha is turned into a blobby liquid height field, then lit with a dark arterial core, a bright scarlet Fresnel rim and wet specular highlights. Viscous drips hang from every bottom edge, stretch, pinch off and fall; extra micro droplets are shed from other edges. Everything is a closed-form function of time, so it renders the same on any frame.

Controls: Preset (Custom, AE Original (CC Glass), Fresh Arterial, Heavy Melt, Dark Coagulated), Drip Density 0..100 (60), Gravity 0.2..2.8 (1.0), Drip Length 15..100 (70), Drip Speed 0..3 (1.0, 0 freezes), Seed, Viscosity 1.2..7.5 (2.6), Choke 6..16 (11), Gloss 0.2..3 (1.65), Blood Core / Blood Rim colours, Light Angle, Light Height, Flip Vertical.

Notes:
- The effect replaces the layer's colours with blood; only the alpha shape is used.
- Drips can only fall inside the layer's frame (no `expandBounds` in .kfplug): put the text/shape on a layer with empty space below it.
- If drips go UP on your phone, turn on **Flip Vertical** (the simulator assumes `vTex.y = 0` is the bottom; unverified on the phone).
- Differences from the HTML studio: see `docs/ports/crimsonfx.md`.

## Low JPEG Quality
Unchanged shader and parameters from Motion Salt FX 1.9.2.
