# InfernoFX port

Source: InfernoFX Fire & Flame Text Studio. The source simulation injects warped fuel alpha into a heat grid, advects heat upwards with FBM curl and cooling, blurs the heat into a halo, maps temperature to Colorama RGBA, and spawns decaying particles at silhouette edges.

| Control | Range | Default |
| --- | --- | --- |
| Flame Height | 20–100 | 55 |
| Turbulence | 0.4–2.6 | 1.45 |
| Wind | 0–2.5 | 1.2 |
| Distortion | 0–100 | 45 |
| Core Visibility | 15–100 | 85 |
| Embers | 0–100 | 45 |
| Quality (rounded) | 1–5 | 3 |
| Palette | Natural Fire / Blue Plasma / Emerald Hellfire | Natural Fire |
| Speed / Seed | 0–3 / 0–100 | 1 / 0 |
| Flip Vertical | Off / On | Off |
| Amount | 0–100% | 0% neutral; 100% on add |

Presets list height / turbulence / wind / distortion / core / embers / palette in order:
- Cinematic Fire: 55 / 1.45 / 1.2 / 45 / 85 / 45 / Natural.
- Wild Raging: 82 / 1.95 / 1.8 / 78 / 70 / 80 / Natural.
- Blue Plasma: 58 / 1.30 / 1.1 / 35 / 88 / 40 / Blue.
- Hellfire Green: 68 / 1.65 / 1.4 / 62 / 80 / 65 / Emerald.

The port traces alpha backwards at half resolution (8–20 taps by Quality) on a wind- and noise-bent path and attenuates temperature with distance. This approximates advection without persisted grids or warm-up. Two quarter-resolution nine-tap blur passes approximate the smoke halo. Sparks use seeded phases and only light if a trace finds fuel below them; their tracks are shorter than the harness particles. The full-size pass maps heat through the original palette stops (continuous rather than quantized) and outputs premultiplied alpha. Speed multiplies layer-relative time; on an unchanged input, speed zero gives a static frame. Pointer injection, text styling, paint, plate and interactive viewport controls are omitted. A padded transparent layer is needed to leave room for flames.
