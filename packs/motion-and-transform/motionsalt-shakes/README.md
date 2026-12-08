# MOTIONSALT Shakes

Five Keyflaw effects that rebuild 11 After Effects shake presets (Sapphire S_Shake / DissolveShake, Video Copilot Twitch, native Turbulent Displace, Continuum Ripple) as named presets.

| Effect | Presets |
|---|---|
| MS Shake | Shake 1, Small Shake |
| MS Twitch Shake | Shake 1/2/3 Twitch, RGB Shake, Small Constant Shake, Build Up Shake |
| MS Dissolve Shake | Shake 2, Shake 3 |
| MS Turbulent Shake | Turbulent 2, Xenoz Style Turb, Trurb Shake |
| MS Warp Shake | Warp Shake |

- Format: `.kfplug` (plugin api 1), pack id `motionsalt.shakes`
- Uses `shared/envelope.glsl`, `noise2.glsl`, `shakecore.glsl`. Parameter mapping: `docs/shake-presets/MAPPING.md`.
- Regenerate effect files: `python3 packs/motion-and-transform/motionsalt-shakes/build_effects.py`.

## Import (Android)
Download the `.kfplug` from the Releases page (tag `motionsalt-shakes-v<version>`), then import it in Keyflaw (Settings > Plugins > Install from file).
