#!/usr/bin/env python3
"""One-way converter: a repo kfpack source tree (source/suite.json + effects/<id>/{effect.json,shader.glsl})
into a kfplug source tree (source/manifest.json + effects/<lowercase id>/{effect.json,pass0.frag}).

  python3 tools/kfpack_to_kfplug.py <pack dir> <plugin id> [--version 2.0.0]

Rules (skill section P): ids lowercase, parameters->params, types lowercase, `step` dropped, COLOR -> three
scalars + a `colors` entry (shader `uniform vec3 uX;` becomes three floats), xxxX/xxxY pairs -> `points`,
expandBounds / usesNativeMotionBlur dropped (no kfplug equivalent). Shader logic is not touched otherwise.
"""
import json
import re
import shutil
import sys
from pathlib import Path


def hex_rgb(s):
    s = s.lstrip("#")
    return [round(int(s[i:i + 2], 16) / 255.0, 4) for i in (0, 2, 4)]


def cap(s):
    return s[0].upper() + s[1:]


def convert_effect(src_dir, dst_root, log):
    ej = json.loads((src_dir / "effect.json").read_text(encoding="utf-8"))
    new_id = ej["id"].lower()
    shader = (src_dir / "shader.glsl").read_text(encoding="utf-8")
    params, colors, points = [], [], []
    scal = {}
    for p in ej.get("parameters", []):
        t = p["type"]
        key = p["key"]
        if t == "COLOR":
            r, g, b = hex_rgb(p["default"])
            for ch, v in zip("RGB", (r, g, b)):
                params.append({"id": key + ch, "label": p["label"] + " " + {"R": "Red", "G": "Green", "B": "Blue"}[ch],
                               "type": "scalar", "default": v, "min": 0, "max": 1, "displayScale": 255,
                               "group": p.get("group", p["label"])})
            colors.append({"label": p["label"], "r": key + "R", "g": key + "G", "b": key + "B"})
            vec = "vec3(u%sR, u%sG, u%sB)" % ((cap(key),) * 3)
            shader = re.sub(r"uniform\s+(?:highp\s+|mediump\s+)?vec3\s+u%s\s*;" % cap(key),
                            "uniform float u%sR;\nuniform float u%sG;\nuniform float u%sB;" % ((cap(key),) * 3), shader)
            shader = re.sub(r"\bu%s\b" % cap(key), vec, shader)
            log.append(f"{new_id}: COLOR '{key}' -> {key}R/G/B scalars + colors entry")
            continue
        q = {"id": key, "label": p["label"], "type": t.lower()}
        if t == "SCALAR":
            q.update(default=p["default"], min=p["min"], max=p["max"])
            scal[key] = q
        elif t == "BOOL":
            q["default"] = int(p["default"])
        elif t == "CHOICE":
            q["default"] = int(p["default"])
            q["options"] = p["options"]
        if "group" in p:
            q["group"] = p["group"]
        params.append(q)
    for k in list(scal):
        if k.endswith("X") and k[:-1] + "Y" in scal:
            base = k[:-1]
            points.append({"label": "Center" if base == "center" else re.sub(r"([a-z])([A-Z])", r"\1 \2", cap(base)),
                           "x": k, "y": base + "Y"})
    out = {"id": new_id, "name": ej["name"], "category": ej["category"], "params": params}
    if colors:
        out["colors"] = colors
    if points:
        out["points"] = points
    out["passes"] = [{"shader": "pass0.frag"}]
    d = dst_root / "effects" / new_id
    d.mkdir(parents=True, exist_ok=True)
    (d / "effect.json").write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    (d / "pass0.frag").write_text(shader, encoding="utf-8")
    if ej.get("expandBounds"):
        log.append(f"{new_id}: expandBounds {ej['expandBounds']} dropped (no kfplug equivalent)")
    return ej["id"], new_id


def main():
    pack = Path(sys.argv[1])
    plug_id = sys.argv[2]
    version = sys.argv[sys.argv.index("--version") + 1] if "--version" in sys.argv else "2.0.0"
    src = pack / "source"
    suite = json.loads((src / "suite.json").read_text(encoding="utf-8"))
    tmp = pack / "_plug"
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir()
    log, idmap = [], {}
    for eid in suite["effects"]:
        old, new = convert_effect(src / "effects" / eid, tmp, log)
        idmap[old] = new
    manifest = {"format": 1, "api": 1, "id": plug_id, "name": suite["name"], "version": version, "versionCode": 1,
                "author": suite.get("author", "MOTIONSALT"), "description": suite.get("description", ""),
                "license": "All rights reserved", "effects": [idmap[e] for e in suite["effects"]]}
    (tmp / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    shutil.rmtree(src)
    tmp.rename(src)
    # test.json: lower-case effect ids and "ID:state" allowBlank entries
    tj = pack / "test.json"
    if tj.exists():
        t = json.loads(tj.read_text(encoding="utf-8"))
        t["allowBlank"] = [re.sub(r"^([^:]+)", lambda m: idmap.get(m.group(1), m.group(1)), x) for x in t.get("allowBlank", [])]
        t["effects"] = {idmap.get(k, k): v for k, v in t.get("effects", {}).items()}
        tj.write_text(json.dumps(t, indent=2) + "\n", encoding="utf-8")
    pj = pack / "pack.json"
    m = json.loads(pj.read_text(encoding="utf-8"))
    m.update(version=version, effects=[idmap[e] for e in m["effects"]], formats=["kfplug"], status="needs simulation")
    pj.write_text(json.dumps(m, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(idmap))
    print("\n".join(log))


if __name__ == "__main__":
    main()
