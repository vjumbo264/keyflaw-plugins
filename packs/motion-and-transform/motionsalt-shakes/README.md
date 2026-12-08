# MOTIONSALT Shakes (pack of 11 presets)

**This is a preset pack, not a shake effect.** Each item is one of Victor's original After Effects shake presets, converted to Keyflaw, with the original name. Apply it and it looks like the original. The user only keyframes the bare minimum.

| Effect (original name) | Original contents | Controls |
|---|---|---|
| Shake 1 | Sapphire S_Shake + Twitch | Amount, Speed, Start Time |
| Shake 2 | Sapphire S_DissolveShake + Twitch | Amount, Speed, Start Time |
| Shake 3 | Sapphire S_DissolveShake + Twitch | Amount, Speed, Start Time |
| Small Shake | Sapphire S_Shake (constant) | Amount, Speed |
| RGB Shake | Twitch slide + RGB split | Amount, Speed, Start Time |
| Small Constent Shake | Twitch slide + light (constant) | Amount, Speed |
| Build Up Shake | Twitch, ramping up | Amount, Speed, Start Time, Build Up Time |
| Warp Shake | Continuum Ripple (constant) | Amount, Speed |
| Turbulent 2 | Turbulent Displace | Amount, Speed |
| Xenoz Style Turb | Turbulent Displace | Amount, Speed, Start Time |
| Trurb Shake | Turbulent Displace | Amount, Speed, Start Time |

- Amount 100 % and Speed 100 % = the original preset. Keyframe Amount (and Speed) to place the shake.
- Format `.kfplug`, pack id `motionsalt.shakes`. Parameter mapping: `docs/shake-presets/MAPPING.md`.
- Regenerate: `python3 packs/motion-and-transform/motionsalt-shakes/build_effects.py` (baked values live in that file; shader templates in `templates/`).

## Import (Android)
Download the `.kfplug` from Releases (tag `motionsalt-shakes-v<version>`), then import it in Keyflaw.
