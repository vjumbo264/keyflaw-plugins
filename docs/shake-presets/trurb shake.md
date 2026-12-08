# trurb shake.ffx

Evidence: decoded from the real preset with `tools/ffx_decode.py` (numbers in `decoded/trurb shake.json`). The .ffx itself is not committed.

- **Effect chain (match names):** ADBE Turbulent Displace
- **Keyflaw target:** effect(s) `ms_turbulent_shake`, named preset(s) `trurb_shake`

## Parameters (name, static value, keyframes)

| Match | Name | Static | Keys |
|---|---|---|---|
| ADBE Turbulent Displace-0001 | Displacement | 1, 0, 0, 0 |  |
| ADBE Turbulent Displace-0002 | Amount |  | 2 |
| ADBE Turbulent Displace-0003 | Size |  | 2 |
| ADBE Turbulent Displace-0004 | Offset (Turbulence) | 0.333333, 0.333333, 0, 0 |  |
| ADBE Turbulent Displace-0005 | Complexity | 1, 0, 0, 0 |  |
| ADBE Turbulent Displace-0006 | Evolution | 0, 0, 0, 0 |  |
| ADBE Turbulent Displace-0007 | Evolution Options | 0, 0, 0, 0 |  |
| ADBE Turbulent Displace-0008 | Cycle Evolution | 0, 0, 0, 0 |  |
| ADBE Turbulent Displace-0009 | Cycle (in Revolutions) | 1, 0, 0, 0 |  |
| ADBE Turbulent Displace-0010 | Random Seed | 0, 0, 0, 0 |  |
| ADBE Turbulent Displace-0011 | Random Seed | 0, 0, 0, 0 |  |
| ADBE Turbulent Displace-0012 | Pinning | 3, 0, 0, 0 |  |
| ADBE Turbulent Displace-0013 | Resize Layer | 0, 0, 0, 0 |  |
| ADBE Turbulent Displace-0014 | Antialiasing for Best Quality | 1, 0, 0, 0 |  |
| ADBE Effect Mask Opacity | -_0_/- | 100, 0, 0, 0 |  |
| ADBE Force CPU GPU | -_0_/- | 1, 0, 0, 0 |  |

## Dropdown lists (values are 1-based)

- ADBE Turbulent Displace-0001: Turbulent / Bulge / Twist / (- / Turbulent Smoother / Bulge Smoother / Twist Smoother / (- / Vertical Displacement / Horizontal Displacement / Cross Displacement
- ADBE Turbulent Displace-0012: None / (- / Pin All / Pin Horizontal / Pin Vertical / Pin Left / Pin Right / Pin Top / Pin Bottom / (- / Pin All Locked / Pin Horizontal Locked / Pin Vertical Locked / Pin Left Locked / Pin Right Locked / Pin Top Locked / Pin Bottom Locked
- ADBE Turbulent Displace-0014: Low / High

## Notes
- No expressions exist in the file; any randomness comes from the host effect.
- Unknown: exact vendor RNG and exact time base of keyframes (1000 or 1024 raw units per frame assumed). Both are re-created, not copied; see MAPPING.md.
