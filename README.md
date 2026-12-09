# keyflaw-plugins

All Keyflaw (Keyflow) shader effect packs by **MOTIONSALT**, in one place. Every pack lives in `packs/<category>/<name>/`,
is validated, linted and rendered headlessly on GitHub Actions, and is published as an importable file on the
[Releases](https://github.com/vjumbo264/keyflaw-plugins/releases) page.

**Import on Android:** open a pack's download link on your phone, then in Keyflaw import the `.kfplug`
(Settings > Plugins > Install from file) or `.kfpack`.

Original bundle for rollback: [Motion Salt FX 1.9.2](https://github.com/vjumbo264/keyflaw-plugins/releases/tag/legacy-motion-salt-fx-1.9.2).

**Status meanings**
- `confirmed on phone` - the owner tried this exact version in Keyflaw (only the owner sets this).
- `passed simulation` - headless render on Actions found no compile errors, blank output or NaN. It does **not**
  prove it works in Keyflaw (see `docs/SIMULATOR_LIMITS.md`).
- `needs simulation` / `simulation failed` - not usable yet.

**Next pack:** ask any AI agent: *"Read AGENTS.md in vjumbo264/keyflaw-plugins and build a new pack: <describe the effect>."*

## Packs

[Color and Light](packs/color-and-light/) · [Glow and Lighting](packs/glow-and-lighting/) · [Blur and Sharpen](packs/blur-and-sharpen/) · [Shadows](packs/shadows/) · [Distortion and Glitch](packs/distortion-and-glitch/) · [Motion and Transform](packs/motion-and-transform/) · [Stylize](packs/stylize/) · [Masks and Cutouts](packs/masks-and-cutouts/) · [Generators](packs/generators/) · [Transitions](packs/transitions/) · [Utilities](packs/utilities/)

| Pack | Effects | Version | Preview | Status | Download |
|---|---|---|---|---|---|
| [MOTIONSALT Blur and Sharpen](packs/blur-and-sharpen/motionsalt-blur-and-sharpen/)<br>`.kfplug` | Clarity (`ms_clarity`)<br>Structure (`ms_structure`)<br>Unsharp Mask (`ms_unsharp_mask`) | 2.0.0 | <img src="packs/blur-and-sharpen/motionsalt-blur-and-sharpen/screenshots/ms_clarity_landscape.png" width="360"> | passed simulation | **[2.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-blur-and-sharpen-v2.0.0/motionsalt.blursharpen-2.0.0.kfplug)** (latest)<br>older: [1.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-blur-and-sharpen-v1.0.0/com.motionsalt.blursharpen-1.0.0.kfpack) |
| [MOTIONSALT Starter](packs/color-and-light/example-starter/)<br>`.kfplug` | Soft Glow (`soft_glow`)<br>Warmth (`warmth`) | 1.0.1 | <img src="packs/color-and-light/example-starter/screenshots/soft_glow_landscape.png" width="360"> | passed simulation | **[1.0.1](https://github.com/vjumbo264/keyflaw-plugins/releases/download/example-starter-v1.0.1/motionsalt.starter-1.0.1.kfplug)** (latest)<br>older: [1.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/example-starter-v1.0.0/motionsalt.starter-1.0.0.kfplug) |
| [MOTIONSALT Color](packs/color-and-light/motionsalt-color/)<br>`.kfplug` | HALD LUT Stealing (`ms_hald_lut`)<br>Levels (`ms_levels`) | 2.0.0 | <img src="packs/color-and-light/motionsalt-color/screenshots/ms_hald_lut_landscape.png" width="360"> | passed simulation | **[2.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-color-v2.0.0/motionsalt.color-2.0.0.kfplug)** (latest)<br>older: [1.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-color-v1.0.0/com.motionsalt.color-1.0.0.kfpack) |
| [MOTIONSALT Distortion](packs/distortion-and-glitch/motionsalt-distortion/)<br>`.kfplug` | Ripple (`ms_bcc_ripple`)<br>Optics Compensation (`ms_optics`)<br>Pinch / Bulge (`ms_pinch_bulge`)<br>Shatter (`ms_shatter_3d`)<br>Squeeze (`ms_squeeze`) | 2.0.0 | <img src="packs/distortion-and-glitch/motionsalt-distortion/screenshots/ms_bcc_ripple_landscape.png" width="360"> | passed simulation | **[2.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-distortion-v2.0.0/motionsalt.distortion-2.0.0.kfplug)** (latest)<br>older: [1.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-distortion-v1.0.0/com.motionsalt.distortion-1.0.0.kfpack) |
| [MOTIONSALT Generators](packs/generators/motionsalt-generators/)<br>`.kfplug` | InfernoFX (`ms_infernofx`) | 1.0.0 | <img src="packs/generators/motionsalt-generators/screenshots/ms_infernofx_landscape.png" width="360"> | passed simulation | **[1.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-generators-v1.0.0/motionsalt.generators-1.0.0.kfplug)** (latest)<br>[.kfpack suite](https://github.com/vjumbo264/keyflaw-plugins/releases/tag/motionsalt-generators-suite-v1.0.0) |
| [MOTIONSALT Masks](packs/masks-and-cutouts/motionsalt-masks/)<br>`.kfplug` | Channel View (`ms_channel_view`)<br>Unmult (`ms_unmult`) | 2.0.0 | <img src="packs/masks-and-cutouts/motionsalt-masks/screenshots/ms_channel_view_landscape.png" width="360"> | passed simulation | **[2.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-masks-v2.0.0/motionsalt.masks-2.0.0.kfplug)** (latest)<br>older: [1.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-masks-v1.0.0/com.motionsalt.masks-1.0.0.kfpack) |
| [MOTIONSALT Stylize](packs/stylize/motionsalt-stylize/)<br>`.kfplug` | CrimsonFX (`ms_crimsonfx`)<br>Low JPEG Quality (`ms_lowjpeg`) | 2.1.0 | <img src="packs/stylize/motionsalt-stylize/screenshots/ms_crimsonfx_landscape.png" width="360"> | passed simulation | **[2.1.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-stylize-v2.1.0/motionsalt.stylize-2.1.0.kfplug)** (latest)<br>older: [1.0.0](https://github.com/vjumbo264/keyflaw-plugins/releases/download/motionsalt-stylize-v1.0.0/com.motionsalt.stylize-1.0.0.kfpack)<br>[.kfpack suite](https://github.com/vjumbo264/keyflaw-plugins/releases/tag/motionsalt-stylize-suite-v1.1.0) |

---
_This file is generated by `python3 tools/kf.py index`; do not edit it by hand._
