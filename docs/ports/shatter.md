# Port spec: Shatter (AE Shatter Studio)  ->  effect `MS_shatter_3d`, pack MOTIONSALT Distortion

Source: `AE_Shatter_Studio_-_After_Effects_3D_Shatter___Puzzle_Engine.html` (three.js r128, Canvas texture). Ported to one
GLSL fragment shader. The historical suite uses `expandBounds` 0.35; the plugin edition is limited to the layer render bounds.

## Controls (id, range, default)
Preset (Custom, Jigsaw 3D, Glass Burst, Brick Wall, Zero Gravity Float, Hex Cyber).
Pattern (Jigsaw Puzzle, Glass Shards (Voronoi), Bricks, Hexagons, Triangles). Repetitions 4..16 (9). Extrusion Depth 0.02..1.2 (0.35). Seed 0..50 (0).
Force X/Y 0..1 (0.5, the harness' force point, centre by default). Force Radius 15..140 (68). Force Strength 0.1..3.5 (1.35). Force Depth -1..1.5 (0.45).
Rotation 0..3.5 (1.2). Gravity -0.5..2.5 (0.85). Viscosity 0..0.85 (0.18). Randomness 0..100 (35).
Timeline: Auto Play (on, uses layer time), Playback Speed 0.1..4 (1), Start Time 0..30 s (0), Frame 0..240 (used when Auto Play is off).
Look: Side Source (fixed color or layer pixels in the plugin edition), Side Color (#3B0764, the harness' extrusion colour), 3D Shading 0..100 (100), Search Quality (Fast 3x3 / Detailed 5x5 tiles).
Harness-only and dropped: text, font, surface style, front colour, shape, image upload, wireframe/forces view, orbit camera, tap-to-shatter.

Presets (values from the file; each overrides pattern, repetitions, extrusion, radius, strength, depth, rotation, gravity, viscosity, randomness):
| preset | pattern | rep | ext | radius | strength | depth | rot | gravity | visc | rand |
|---|---|---|---|---|---|---|---|---|---|---|
| Jigsaw 3D (= default look) | puzzle | 9 | 0.35 | 68 | 1.35 | 0.45 | 1.2 | 0.85 | 0.18 | 35 |
| Glass Burst | glass | 12 | 0.14 | 95 | 2.35 | 0.85 | 2.2 | 1.15 | 0.08 | 55 |
| Brick Wall | bricks | 8 | 0.58 | 62 | 1.10 | 0.35 | 0.7 | 1.45 | 0.12 | 25 |
| Zero Gravity Float | puzzle | 10 | 0.42 | 85 | 0.75 | 0.55 | 0.8 | 0.00 | 0.48 | 45 |
| Hex Cyber | hexagons | 11 | 0.32 | 80 | 1.50 | 0.65 | 1.5 | 0.40 | 0.22 | 30 |

## Algorithm (harness, in words)
The layer is a plane 6.4 x (6.4 / aspect) world units. It is cut into pieces (pattern); each piece is an extruded prism of depth `Extrusion`.
A blast wave starts at the force point and grows by `0.14 * max(0.4, Strength)` units per frame (60 fps); `maxRadius = Radius% * 6.4 * 0.65`.
A piece within `maxRadius` is hit when the wave reaches its centre (`impact = (dist - 0.05) / waveSpeed`); outside the radius it never moves.
After impact (`el` frames): outward velocity `Strength * 0.055 * falloff`, falloff `max(0.15, 1 - dist / maxRadius)`, random scatter by Randomness, depth velocity from Force Depth,
drag `max(0.85, 1 - Viscosity * 0.045)` per frame, gravity `Gravity * 0.0028 * mass`. The harness integrates this as a closed-form geometric series, which is reused unchanged.
Rotation about x/y/z = `rand * Rotation * 0.045 * (0.5 + falloff) * el * 2` (three.js Euler XYZ).

## Shader port (stateless)
1. `frame = (time - Start Time) * 60 * Playback Speed` (Auto Play) or the Frame control. `frame <= 0` outputs the source untouched.
2. Per pixel: estimate the home position that lands here (3-step fixed point with the random-free motion, including perspective), then test the 3x3 (or 5x5) tiles around it
   (x2 for the triangle patterns). Per tile: hash-seeded random numbers (stable per tile and Seed), motion at `frame`, bounding reject, rotation matrix, ray from the camera (7.6 units, +z)
   through the pixel, intersection with the front cap, mid plane and back plane of the tilted slab. The nearest hit wins.
3. Front/back cap hit and layer alpha > 0.08 (the harness' `alphaTest`): colour = source at the tile-local position, shaded by the harness' 3-point lights divided by the flat-state lighting, so an unrotated tile equals the source.
   Wall hit (mid/back plane inside the outline while the front plane missed) and layer alpha > 0.08 there: Side Color shaded the same way.
4. Tiles: puzzle edges use a neck + round bulb (tab or blank, direction hashed per edge), glass/triangles split a jittered vertex grid into two triangles per quad (jitter 0.38 / 0.05, random diagonal), bricks use half-offset rows with 0.004 gaps, hexagons use radius `0.62 * cellWidth * 0.98`.

## What could not be reproduced exactly (also in SIMULATOR_LIMITS / pack README)
- 3D extrusion is a per-pixel ray cast of a tilted slab (no real mesh): caps and walls are right, there is no bevel (the harness bevel is ~0.014 units) and no specular highlight (harness material roughness 0.28 / metalness 0.15).
- Front face is placed on the layer plane (the harness centres the slab on it) so that frame 0 equals the source; with big Extrusion the pieces are thicker toward the back than in the harness.
- Walls only appear where the layer has alpha, so text or shapes extrude along their own outline (the harness extruded the whole square tile and only alpha-tested the caps).
- Glass Shards: the harness label says Voronoi but its geometry is a jittered grid split into triangles; the port follows the geometry. Triangles is the same with jitter 0.05.
- The tile that covers a pixel is searched in a bounded window. Pieces thrown very far by Randomness can occasionally be missed at the edges of the window (Detailed uses 5x5). Pieces from near the force point that overtake outer pieces are only resolved when both are inside the window.
- Edges of pieces are not anti-aliased.
- Frame range: the harness stopped at frame 240; Auto Play keeps going so pieces keep falling out of frame. Frame control is limited to 0..240.
- The random layout (tab directions, jitter, random velocities) is seeded (Seed 0..50), the harness used Math.random per rebuild.
- Hexagon and brick gaps (about 1 to 2 percent) are visible in the intact part, as in the harness.
- Camera is fixed (no orbit). Pieces behind the camera (z > 7.2) are dropped.
- Cost: up to 25 tile tests (50 for triangle patterns at Detailed) per pixel with early bounding rejects. Not measurable here against the app's 500 ms limit on 1080x1920; use Fast on weak phones.
