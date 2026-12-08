# After Effects -> Keyflaw mapping (MOTIONSALT Shakes 1.0.0)

Source: the 11 presets decoded with `tools/ffx_decode.py` (see `docs/shake-presets/<file>.md`, `decoded/*.json`). Re-implemented from documented behaviour, not vendor code. Pixel-style amplitudes are scaled to frame height so they are resolution independent.

## Files -> effects -> named presets
| .ffx | Host effects found | Keyflaw effect | Preset id |
|---|---|---|---|
| shake 1 | Sapphire S_Shake + Video Copilot Twitch | `ms_shake` + `ms_twitch` | `shake_1`, `shake_1_twitch` |
| small shake | Sapphire S_Shake | `ms_shake` | `small_shake` |
| shake 2 | Sapphire S_DissolveShake + Twitch | `ms_dissolve_shake` + `ms_twitch` | `shake_2`, `shake_2_twitch` |
| shake 3 | Sapphire S_DissolveShake + Twitch | `ms_dissolve_shake` + `ms_twitch` | `shake_3`, `shake_3_twitch` |
| Turbulent 2 / Xenoz style turb / trurb shake | AE Turbulent Displace | `ms_turbulent_shake` | `turbulent_2`, `xenoz_style`, `trurb_shake` |
| rgb shake | Twitch (Slide + RGB split) | `ms_twitch` | `rgb_shake` |
| small constent shake | Twitch (Slide + Light) | `ms_twitch` | `small_constant` |
| build up shake | Twitch (Slide, ramped) | `ms_twitch` | `build_up` (rise time) |
| warp shake | Boris Continuum BCC3Ripple (not Twitch) | `ms_warp_shake` | `warp_shake` |

## Parameter groups
| AE control | Keyflaw control | Note |
|---|---|---|
| S_Shake Amplitude, Frequency, Style, Drift, seed | `amount`, `frequency`, `style` (dropdown), `drift`, `seed` | sine-free hashed value noise |
| X/Y/Z/Tilt Rand and Wave amp/freq | `xRand`..`tWave`, `randFreq`, `waveFreq` | px values relative to frame height |
| Red/Green/Blue amplitude and phase, RGB randomness | `rAmp`..`bPhase`, `rgbRand` | per-channel sampling offset |
| Motion Blur Length/Amount | `motionBlur`, `blurLen` | capped taps, spatial approximation of shutter |
| Wrap/edge (No/Tile/Reflect; Mirror/Tile/Ignore/Expand) | `edgeX/edgeY`, `edge` | Transparent / Tile / Mirror / Clamp |
| Ease In/Out and keyframed ramps | `envMode`, `startTime`, `rise`, `hold`, `release`, `gap` | Constant / One Hit / Looping; keyframe spans became these timings |
| Dissolve percent, change time, speed | `dissolve*`, `transDir`, `autoTrans` | see limits below |
| Turbulent Amount/Size/Offset/Evolution/Pinning/Complexity | `amount`, `size`, `offsetX/Y`, `evolution*`, `pinning`, `complexity` | Size/Amount keyframes became `sizeEnd` + `morphTime` |
| Ripple radius, height, wave width, light controls | `radius`, `height`, `waveWidth*`, `light*` | |
| Twitch Slide amount/twitches/direction/spread, RGB split, blur, Light | `slide*`, `rgbSplit`, `slideBlur`, `light*` | only Slide and Light were enabled in every file |

## Dropped / approximated (and why)
- Mocha, Crop, Mask from Layer/Path, Load/Save Preset, Mask-mode fields: need host features Keyflaw lacks.
- Blur, Color, Scale, Time operators of Twitch: disabled in every file.
- S_DissolveShake's second clip input: Keyflaw effects have one input; dissolve is approximated by dissolving the shaken image against the unshaken one.
- Sapphire/Continuum RNG sequences cannot match; look matches in character, not frame-for-frame.
- Point params stored normalised in 3 files: treated as frame centre. Keyframe time base (1000/1024 units per frame) is unconfirmed; only used to pick default durations.
