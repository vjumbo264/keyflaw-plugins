#!/usr/bin/env python3
"""Writes docs/shake-presets/<file>.md specs from docs/shake-presets/decoded/*.json (our own decoded numbers)."""
import json
from pathlib import Path
R = Path(__file__).resolve().parents[1] / "docs" / "shake-presets"
TARGET = {
 "shake 1": ("ms_shake + ms_twitch", "shake_1 + shake_1_twitch"),
 "small shake": ("ms_shake", "small_shake"),
 "shake 2": ("ms_dissolve_shake + ms_twitch", "shake_2 + shake_2_twitch"),
 "shake 3": ("ms_dissolve_shake + ms_twitch", "shake_3 + shake_3_twitch"),
 "Turbulent 2": ("ms_turbulent_shake", "turbulent_2"),
 "Xenoz style turb": ("ms_turbulent_shake", "xenoz_style"),
 "trurb shake": ("ms_turbulent_shake", "trurb_shake"),
 "rgb shake": ("ms_twitch", "rgb_shake"),
 "build up shake": ("ms_twitch", "build_up"),
 "small constent shake": ("ms_twitch", "small_constant"),
 "warp shake": ("ms_warp_shake", "warp_shake"),
}
def fmt(v):
    return ", ".join(("%g" % x) for x in v[:4]) if v else ""
for f in sorted((R / "decoded").glob("*.json")):
    d = json.loads(f.read_text()); n = f.stem
    eff, pre = TARGET[n]
    L = [f"# {n}.ffx", "", "Evidence: decoded from the real preset with `tools/ffx_decode.py` (numbers in `decoded/%s.json`). The .ffx itself is not committed." % n, "",
         f"- **Effect chain (match names):** {' -> '.join(c[1] for c in d['chain'] if len(c) > 1 and 'sentinel' not in c[1])}",
         f"- **Keyflaw target:** effect(s) `{eff}`, named preset(s) `{pre}`", ""]
    L += ["## Parameters (name, static value, keyframes)", "", "| Match | Name | Static | Keys |", "|---|---|---|---|"]
    for p in d["params"]:
        if not p["name"]: continue
        k = len(p["keyframes"]) if p["keyframes"] else 0
        L.append(f"| {p['match']} | {p['name']} | {fmt(p['static'])} | {k or ''} |")
    if d["popups"]:
        L += ["", "## Dropdown lists (values are 1-based)", ""]
        for k, v in d["popups"].items(): L.append(f"- {k}: {' / '.join(v)}")
    L += ["", "## Notes", "- No expressions exist in the file; any randomness comes from the host effect.",
          "- Unknown: exact vendor RNG and exact time base of keyframes (1000 or 1024 raw units per frame assumed). Both are re-created, not copied; see MAPPING.md.", ""]
    (R / f"{n}.md").write_text("\n".join(L))
    print("wrote", n)
