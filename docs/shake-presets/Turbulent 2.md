# Turbulent 2.ffx

Evidence: decoded from the real preset with `tools/ffx_decode.py` (numbers in `decoded/Turbulent 2.json`). The .ffx itself is not committed.

- **Effect chain (match names):** ADBE Turbulent Displace
- **Keyflaw target:** effect(s) `ms_turbulent_shake`, named preset(s) `turbulent_2`

## Parameters (name, static value, keyframes)

| Match | Name | Static | Keys |
|---|---|---|---|
| ADBE End of path sentinel | Size |  | 1 |

## Notes
- No expressions exist in the file; any randomness comes from the host effect.
- Unknown: exact vendor RNG and exact time base of keyframes (1000 or 1024 raw units per frame assumed). Both are re-created, not copied; see MAPPING.md.
