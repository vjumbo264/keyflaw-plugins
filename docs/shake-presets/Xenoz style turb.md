# Xenoz style turb.ffx

Evidence: decoded from the real preset with `tools/ffx_decode.py` (numbers in `decoded/Xenoz style turb.json`). The .ffx itself is not committed.

- **Effect chain (match names):** ADBE Turbulent Displace -> ADBE Turbulent Displace
- **Keyflaw target:** effect(s) `ms_turbulent_shake`, named preset(s) `xenoz_style`

## Parameters (name, static value, keyframes)

| Match | Name | Static | Keys |
|---|---|---|---|
| ADBE End of path sentinel | Amount |  | 2 |
| ADBE End of path sentinel | Size |  | 2 |

## Notes
- No expressions exist in the file; any randomness comes from the host effect.
- Unknown: exact vendor RNG and exact time base of keyframes (1000 or 1024 raw units per frame assumed). Both are re-created, not copied; see MAPPING.md.
