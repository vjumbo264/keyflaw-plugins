# MOTIONSALT Shakes (pack of 11 presets)

**This is a preset pack, not a shake effect.** Each item is one of Victor's original After Effects shake presets, converted to Keyflaw, with the original name. Apply it and it looks like the original.

| Effect (original name) | Original contents | Controls |
|---|---|---|
| Shake 1 | Sapphire S_Shake + Twitch | Amount, Speed, Duration (0.50 s), Start Time, Motion Blur |
| Shake 2 | Sapphire S_DissolveShake + Twitch | Amount, Speed, Duration (0.38 s), Start Time, Motion Blur |
| Shake 3 | Sapphire S_DissolveShake + Twitch | Amount, Speed, Duration (0.38 s), Settle After, Start Time, Motion Blur |
| Small Shake | Sapphire S_Shake (constant) | Amount, Speed, Duration (0 = never settles), Start Time, Motion Blur |
| RGB Shake | Twitch slide + RGB split | Amount, Speed, Duration (0.36 s), Start Time, Motion Blur |
| Small Constent Shake | Twitch slide + light (constant) | Amount, Speed, Duration (0 = never settles), Start Time, Motion Blur |
| Build Up Shake | Twitch, ramping up | Amount, Speed, Duration (2.82 s), Start Time, Build Up Time, Motion Blur |
| Warp Shake | Continuum Ripple (soft fade + lighting) | Amount, Speed, Duration (0 = never settles), Start Time, Motion Blur |
| Turbulent 2 | Turbulent Displace (constant) | Amount, Speed, Duration (0 = never settles), Start Time, Motion Blur |
| Xenoz Style Turb | Turbulent Displace | Amount, Speed, Duration (1.03 s), Start Time, Motion Blur |
| Trurb Shake | Turbulent Displace | Amount, Speed, Duration (0.70 s), Start Time, Motion Blur |

- Amount 100 %, Speed 100 %, Motion Blur 100 % = the original preset look with 1/48 s temporal shutter blur.
- **Duration (s)**: set `0` for continuous shake (never settles), or any positive length to ease out cleanly.
- Format `.kfplug`, pack id `motionsalt.shakes`. Parameter mapping: `docs/shake-presets/MAPPING.md`.
- Regenerate: `python3 packs/motion-and-transform/motionsalt-shakes/build_effects.py` (baked values live in that file; shader templates in `templates/`).

## Import (Android)

Download the `.kfplug` from Releases (tag `motionsalt-shakes-v<version>`), then import it in Keyflaw.
