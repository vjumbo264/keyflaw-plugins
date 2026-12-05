"""Validator for .kfplug (Keyflaw plugin api 1) pack folders. Rules from skills/keyflaw-effect-builder/SKILL.md section P.

Improvements over the skill's embedded kfplug_build.py (see docs/FINDINGS.md): loop bounds may be `const int`
names, uniform declarations may carry precision qualifiers or comma lists, JSON errors carry line numbers,
file/line locations map back through shared includes.
"""
import re
from pathlib import Path

from .common import is_num, load_json_strict, uname
from .glsl import find_loops, mask_comments, parse_uniforms, parse_varyings

CATS = {"Blur", "Warna", "Stilisasi", "Distorsi", "Gerak", "Generator", "Keying", "Transisi"}
PTYPES = {"scalar", "bool", "choice"}
OKEXT = {".json", ".frag", ".png", ".txt"}
BUILTIN_UNIFORMS = {"uTexture": "sampler2D", "uInput": "sampler2D", "uOriginal": "sampler2D", "uPrev": "sampler2D",
                    "uTexelSize": "vec2", "uSrcTexelSize": "vec2", "uTime": "float", "uLayerDuration": "float",
                    "uPyramidScale": "float"}
RESERVED = {"uEffectBackdrop", "uLut", "uSpectrum", "uMap", "uLayerToLocal", "uLocalToUv"}
VARYINGS = {"vTex": "vec2", "vLayerUv": "vec2"}
KFPACK_ONLY_FIELDS = ("parameters", "expandBounds", "usesNativeMotionBlur")
SCALES = [1.0 / (2 ** k) for k in range(0, 9)]


def validate(root, diags, linemaps=None):
    """Validate the staged folder `root`. Returns a model dict (or None when unusable)."""
    root = Path(root)
    linemaps = linemaps or {}
    E, W = diags.error, diags.warn
    mpath = root / "manifest.json"
    if not mpath.exists():
        E("manifest-missing", "manifest.json", None, "manifest.json must be at the pack root (source/manifest.json)")
        return None
    mf = load_json_strict(mpath, diags, "manifest.json") or {}
    if mf.get("format") != 1 or mf.get("api") != 1:
        E("manifest-format", "manifest.json", None, "'format' and 'api' must both be 1")
    if not re.fullmatch(r"[a-z0-9_-]+(\.[a-z0-9_-]+){1,4}", str(mf.get("id", ""))):
        E("manifest-id", "manifest.json", None, f"id '{mf.get('id')}' needs 2-5 dot-separated parts of [a-z0-9_-], "
                                              "e.g. motionsalt.glitch")
    for k in ("name", "version"):
        if not mf.get(k):
            E("manifest-field", "manifest.json", None, f"'{k}' must not be empty")
    if mf.get("version") and not re.fullmatch(r"\d+\.\d+\.\d+", str(mf["version"])):
        W("manifest-semver", "manifest.json", None, f"version '{mf['version']}' is not MAJOR.MINOR.PATCH")
    vc = mf.get("versionCode")
    if not (isinstance(vc, int) and not isinstance(vc, bool) and vc >= 1):
        E("manifest-versioncode", "manifest.json", None, "versionCode must be a whole number >= 1 (raise it every release)")
    for k in ("author", "description", "license"):
        if k not in mf:
            W("manifest-field", "manifest.json", None, f"'{k}' missing (shown on the pack card)")
    listed = mf.get("effects", [])
    if not isinstance(listed, list) or not listed:
        E("manifest-effects", "manifest.json", None, "'effects' must be a non-empty list of effect ids")
        listed = []
    if len(set(listed)) != len(listed):
        E("manifest-effects", "manifest.json", None, "'effects' lists an id twice")

    eroot = root / "effects"
    folders = {p.name: p for p in eroot.glob("*") if p.is_dir()} if eroot.is_dir() else {}
    for n in listed:
        if n not in folders:
            E("effect-folder", "manifest.json", None, f"lists effect '{n}' but effects/{n}/ does not exist")
    for n in folders:
        if n not in listed:
            W("effect-unlisted", f"effects/{n}", None, "folder is not listed in manifest.effects (Keyflaw ignores it)")

    allf = [p for p in root.rglob("*") if p.is_file()]
    for p in allf:
        r = p.relative_to(root).as_posix()
        if p.suffix.lower() not in OKEXT or p.name in (".DS_Store", "Thumbs.db"):
            E("file-type", r, None, "file type not allowed in a .kfplug (only .json .frag .png .txt)")
        if not r.isascii() or ":" in r or "\\" in r or ".." in r:
            E("file-name", r, None, "entry name must be plain ASCII with '/' separators, no ':' '\\' or '..'")
    if len(allf) > 64:
        E("limit-entries", None, None, f"{len(allf)} files; a .kfplug may hold at most 64 entries")
    if sum(p.stat().st_size for p in allf) > 8 * 1024 * 1024:
        E("limit-size", None, None, "pack is over 8 MB extracted")
    icon = root / "icon.png"
    if icon.exists() and icon.read_bytes()[:8] == b"\x89PNG\r\n\x1a\n":
        w, h = int.from_bytes(icon.read_bytes()[16:20], "big"), int.from_bytes(icon.read_bytes()[20:24], "big")
        if w > 256 or h > 256:
            E("icon-size", "icon.png", None, f"icon is {w}x{h}; max 256x256")

    model = {"format": "kfplug", "manifest": mf, "effects": []}
    packed = []
    for n in listed:
        if n in folders:
            eff = _effect(root, folders[n], diags, linemaps)
            if eff:
                model["effects"].append(eff)
                packed.append(n)
    model["files"] = ["manifest.json"] + [x for x in ("icon.png", "LICENSE.txt") if (root / x).exists()] + \
        [f for e in model["effects"] for f in e["files"]]
    return model


def _effect(root, d, diags, linemaps):
    E, W = diags.error, diags.warn
    eid = d.name
    tag = f"effects/{eid}/effect.json"
    if not (d / "effect.json").exists():
        E("effect-missing", tag, None, "effect.json missing")
        return None
    m = load_json_strict(d / "effect.json", diags, tag)
    if not isinstance(m, dict):
        return None
    for k in KFPACK_ONLY_FIELDS:
        if k in m:
            E("kfpack-field", tag, None, f"'{k}' is a .kfpack field; in a .kfplug use 'params' / 'passes' of objects "
                                         "(never mix the two formats)")
    if m.get("id") != eid:
        E("effect-id", tag, None, f"id '{m.get('id')}' must equal the folder name '{eid}'")
    if not re.fullmatch(r"[a-z0-9_-]{1,32}", str(m.get("id", ""))):
        E("effect-id", tag, None, "id must be lowercase [a-z0-9_-], max 32 characters")
    if not m.get("name"):
        E("effect-name", tag, None, "name missing")
    if m.get("category") not in CATS:
        E("effect-category", tag, None, f"category '{m.get('category')}' must be one of {sorted(CATS)}")
    params = m.get("params", [])
    if not isinstance(params, list):
        E("params", tag, None, "'params' must be a list")
        params = []
    if len(params) > 40:
        E("params", tag, None, f"{len(params)} params; max 40")
    pm = {}
    for p in params:
        if not isinstance(p, dict):
            E("param", tag, None, "every param must be an object")
            continue
        i = p.get("id", "")
        if i in pm:
            E("param-dup", tag, None, f"duplicate param id '{i}'")
        pm[i] = p
        if "key" in p:
            E("kfpack-field", tag, None, f"param '{i}' uses 'key' (kfpack); a .kfplug param uses 'id'")
        if not re.fullmatch(r"[A-Za-z][A-Za-z0-9]{0,31}", str(i)):
            E("param-id", tag, None, f"bad param id '{i}' (letter then letters/digits, max 32)")
        if not p.get("label"):
            E("param-label", tag, None, f"param '{i}' needs a label")
        t = p.get("type", "scalar")
        if t not in PTYPES:
            E("param-type", tag, None, f"param '{i}' type '{t}' must be scalar, bool or choice (no COLOR in kfplug: "
                                       "use a 'colors' entry with 3 scalars)")
            continue
        if "step" in p:
            W("param-step", tag, None, f"param '{i}' has 'step' (a kfpack field; ignored by kfplug)")
        if t == "scalar":
            if not all(is_num(p.get(k)) for k in ("default", "min", "max")):
                E("param-range", tag, None, f"scalar '{i}' needs numeric default, min and max")
            elif not (p["min"] < p["max"] and p["min"] <= p["default"] <= p["max"]):
                E("param-range", tag, None, f"scalar '{i}': need min < max and min <= default <= max "
                                            f"(got {p['min']}, {p['default']}, {p['max']})")
            if "displayScale" in p and not (is_num(p["displayScale"]) and p["displayScale"] > 0):
                E("param-displayscale", tag, None, f"'{i}' displayScale must be > 0")
        elif t == "bool":
            if p.get("default") not in (0, 1) or isinstance(p.get("default"), bool):
                E("param-range", tag, None, f"bool '{i}' default must be 0 or 1")
        else:
            o = p.get("options")
            if not (isinstance(o, list) and len(o) >= 2 and all(isinstance(x, str) for x in o)):
                E("param-options", tag, None, f"choice '{i}' needs 'options' with 2+ labels")
            elif not (isinstance(p.get("default"), int) and not isinstance(p.get("default"), bool)
                      and 0 <= p["default"] < len(o)):
                E("param-range", tag, None, f"choice '{i}' default must be an option index 0..{len(o) - 1}")

    def kind(n):
        return pm[n].get("type", "scalar") if n in pm else None

    for c in m.get("colors", []):
        for k in "rgb":
            if kind(c.get(k)) != "scalar":
                E("colors", tag, None, f"colors.{k} must name a scalar param (got '{c.get(k)}')")
        if "enabled" in c and kind(c["enabled"]) != "bool":
            E("colors", tag, None, "colors.enabled must name a bool param")
    for c in m.get("points", []):
        for k in ("x", "y"):
            if kind(c.get(k)) != "scalar":
                E("points", tag, None, f"points.{k} must name a scalar param (got '{c.get(k)}')")
    for pr in m.get("presets", []):
        for k, v in pr.get("values", {}).items():
            if k not in pm:
                E("preset", tag, None, f"preset '{pr.get('id')}' uses unknown param '{k}'")
            elif kind(k) == "scalar" and is_num(v) and is_num(pm[k].get("min")) and not (pm[k]["min"] <= v <= pm[k]["max"]):
                E("preset", tag, None, f"preset '{pr.get('id')}': {k}={v} is outside {pm[k]['min']}..{pm[k]['max']}")
    for key in ("newInstanceValues", "thumbnailValues"):
        for k, v in m.get(key, {}).items():
            if k not in pm:
                E(key, tag, None, f"{key} uses unknown param '{k}'")
            elif kind(k) == "scalar" and is_num(v) and is_num(pm[k].get("min")) and not (pm[k]["min"] <= v <= pm[k]["max"]):
                E(key, tag, None, f"{key}: {k}={v} is outside {pm[k]['min']}..{pm[k]['max']}")
    for p in params:
        for k in ("hiddenWhenOn", "shownForChoice"):
            if isinstance(p, dict) and k in p and p[k] not in pm:
                E("param-visibility", tag, None, f"'{p.get('id')}' {k} names unknown param '{p[k]}'")
    if "thumbnailStyle" in m and m["thumbnailStyle"] not in ("full", "split"):
        E("thumbnail", tag, None, "thumbnailStyle must be 'full' or 'split'")
    if "thumbnailInset" in m and not (is_num(m["thumbnailInset"]) and 0 <= m["thumbnailInset"] < 0.5):
        E("thumbnail", tag, None, "thumbnailInset must be 0 <= x < 0.5")
    if m.get("presets") is not None and len(m.get("presets", [])) == 0:
        W("presets", tag, None, "no presets; add 2-3 so people see what the effect does")
    elif "presets" not in m:
        W("presets", tag, None, "no presets; add 2-3 so people see what the effect does")
    if "newInstanceValues" not in m and any(p.get("default") == 0 for p in params if isinstance(p, dict)):
        W("new-instance", tag, None, "defaults should leave the picture unchanged; put the starting strength in "
                                     "newInstanceValues so a freshly added effect is visible")

    ps = m.get("passes", [])
    if not (isinstance(ps, list) and 1 <= len(ps) <= 8):
        E("passes", tag, None, "needs 1 to 8 passes: [{\"shader\": \"pass0.frag\"}, ...]")
        return None
    used, files, shaders = set(), [], []
    declared_by_pass = []
    for n, p in enumerate(ps):
        if not isinstance(p, dict):
            E("pass", tag, None, f"pass {n} must be an object like {{\"shader\": \"pass{n}.frag\"}} (kfpack-style "
                                 "strings are not valid in a .kfplug)")
            continue
        f = p.get("shader")
        if not f or not (d / f).is_file():
            E("pass-shader", tag, None, f"pass {n}: shader '{f}' not found in effects/{eid}/")
            continue
        if not f.endswith(".frag"):
            E("pass-shader", tag, None, f"pass {n}: shader file '{f}' must end in .frag")
        files.append(f"effects/{eid}/{f}")
        rel = f"effects/{eid}/{f}"
        decl = _shader(rel, (d / f).read_text(encoding="utf-8"), {uname(i) for i in pm}, diags,
                       linemaps.get(rel))
        used |= decl
        shaders.append(rel)
        declared_by_pass.append(decl)
        if "prevPass" in p and not (isinstance(p["prevPass"], int) and not isinstance(p["prevPass"], bool)
                                    and 0 <= p["prevPass"] < n):
            E("pass-prevpass", tag, None, f"pass {n}: prevPass must be the index of an EARLIER pass (0..{n - 1})")
        if "prevPass" in p and "uPrev" not in decl:
            W("pass-prevpass", rel, None, "prevPass is set but the shader never declares uPrev")
        if "uPrev" in decl and "prevPass" not in p:
            W("pass-prevpass", rel, None, "shader declares uPrev but the pass has no prevPass (uPrev is undefined)")
        if "scale" in p and not (is_num(p["scale"]) and any(abs(p["scale"] - s) < 1e-6 for s in SCALES)):
            E("pass-scale", tag, None, f"pass {n}: scale must be 1, 0.5, 0.25 ... 1/256 (got {p['scale']})")
        if "requiredParam" in p and p["requiredParam"] not in pm:
            E("pass-requiredparam", tag, None, f"pass {n}: requiredParam '{p['requiredParam']}' is not a param")
        if "requiredMinimum" in p and "requiredParam" not in p:
            W("pass-requiredparam", tag, None, f"pass {n}: requiredMinimum without requiredParam is ignored")
        if "floatTarget" in p and not isinstance(p["floatTarget"], bool):
            E("pass-floattarget", tag, None, f"pass {n}: floatTarget must be true or false")
        if "compOctaves" in p and not (isinstance(p["compOctaves"], int) and p["compOctaves"] >= 1):
            E("pass-compoctaves", tag, None, f"pass {n}: compOctaves must be a whole number >= 1")
        unknown = set(p) - {"shader", "scale", "prevPass", "floatTarget", "compOctaves", "requiredParam", "requiredMinimum"}
        if unknown:
            W("pass-field", tag, None, f"pass {n}: unknown field(s) {sorted(unknown)} (ignored by Keyflaw?)")
    for i in pm:
        if uname(i) not in used:
            W("param-unused", tag, None, f"param '{i}' is never declared as 'uniform float {uname(i)};' in any shader "
                                         "(its slider will do nothing)")
    if "colors" in m:
        pass
    return {"id": eid, "meta": m, "params": pm, "files": ["effects/%s/effect.json" % eid] + list(dict.fromkeys(files)),
            "shaders": shaders}


def _shader(rel, src, pids, diags, linemap):
    """Structural checks of one pass shader; returns the set of declared uniform names."""
    E, W = diags.error, diags.warn
    code = mask_comments(src)

    def loc(pos):
        line = code.count("\n", 0, pos) + 1 if pos is not None else None
        if linemap and line and 0 < line <= len(linemap):
            return linemap[line - 1]
        return rel, line

    if len(src.encode()) > 32768:
        E("shader-size", rel, None, "shader is over 32 KB")
    m = re.search(r"#\s*(version|extension)", code)
    if m:
        f, l = loc(m.start())
        E("shader-directive", f, l, "#version / #extension are not allowed (Keyflow supplies them)")
    if "gl_FragColor" not in code:
        E("shader-output", rel, None, "shader never writes gl_FragColor")
    if not re.search(r"void\s+main\s*\(", code):
        E("shader-main", rel, None, "no 'void main()'")
    m = re.search(r"\btexture\s*\(", code)
    if m:
        f, l = loc(m.start())
        E("shader-texture", f, l, "use texture2D(), not texture() (GLSL ES 1.00)")
    for m in re.finditer(r"(?<![\w.])\bin\s+(?:vec\d|float)\s+\w+|\blayout\s*\(", code):
        f, l = loc(m.start())
        E("shader-syntax", f, l, "GLSL ES 3.00 syntax ('in'/'layout'); use varying/uniform (GLSL ES 1.00)")
    if code.count("{") != code.count("}") or code.count("(") != code.count(")"):
        E("shader-balance", rel, None, "unbalanced braces or parentheses")
    for typ, name, line in parse_uniforms(code):
        f, l = (linemap[line - 1] if linemap and 0 < line <= len(linemap) else (rel, line))
        if name in RESERVED:
            E("uniform-reserved", f, l, f"{name} is reserved for a later api; do not declare it")
        elif name in BUILTIN_UNIFORMS:
            if BUILTIN_UNIFORMS[name] != typ:
                E("uniform-type", f, l, f"{name} must be declared '{BUILTIN_UNIFORMS[name]}', found '{typ}'")
        elif name in pids:
            if typ != "float":
                E("uniform-type", f, l, f"{name} must be 'uniform float' (also bool/choice params), found '{typ}'")
        else:
            W("uniform-unbound", f, l, f"{name} has no matching param (its value will always be 0)")
    for typ, name, line in parse_varyings(code):
        f, l = (linemap[line - 1] if linemap and 0 < line <= len(linemap) else (rel, line))
        if name not in VARYINGS:
            E("varying-unknown", f, l, f"varying '{name}' is not supplied by Keyflow (only vTex, vLayerUv)")
        elif VARYINGS[name] != typ:
            E("varying-type", f, l, f"{name} must be vec2")
    return {n for _, n, _ in parse_uniforms(code)}
