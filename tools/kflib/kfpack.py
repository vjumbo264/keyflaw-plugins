"""Validator for .kfpack (suite.json + effects/<id>/effect.json + shader files). Rules from SKILL.md sections 0-11."""
import re
from pathlib import Path

from .common import is_num, load_json_strict, uname
from .glsl import mask_comments, parse_uniforms, parse_varyings

PARAM_TYPES = {"SCALAR", "BOOL", "CHOICE", "COLOR"}
CATEGORIES = {"Distorsi", "Stilisasi", "Blur", "Warna", "Gerak", "Simulasi", "Generator", "Transisi", "Keying",
              "Perspective", "Custom"}
BUILTIN = {"uTexture": "sampler2D", "uTime": "float", "uTexelSize": "vec2"}
NEW_FEATURES = ("passes", "expandBounds", "usesNativeMotionBlur")


def _ver(s):
    try:
        return tuple(int(x) for x in str(s).split("."))
    except ValueError:
        return (0,)


def validate(root, diags, linemaps=None):
    root = Path(root)
    linemaps = linemaps or {}
    E, W = diags.error, diags.warn
    sp = root / "suite.json"
    if not sp.exists():
        E("suite-missing", "suite.json", None, "suite.json must be at the pack root (source/suite.json)")
        return None
    suite = load_json_strict(sp, diags, "suite.json") or {}
    for k in ("id", "name", "author", "version", "description"):
        if k not in suite:
            E("suite-field", "suite.json", None, f"missing '{k}'")
    if suite.get("id") and not re.fullmatch(r"[A-Za-z0-9_.-]+", str(suite["id"])):
        E("suite-id", "suite.json", None, "id may use letters, digits, '_', '.', '-'")
    elif suite.get("id") and "." not in str(suite["id"]):
        W("suite-id", "suite.json", None, "suite id should be reverse-domain (e.g. com.motionsalt.pack); a bare word "
                                          "once failed to list (SKILL.md 0.5)")
    if "category" not in suite:
        W("suite-category", "suite.json", None, "suite 'category' missing; working packs repeat the effects' category "
                                                "here (SKILL.md 0.5)")
    eroot = root / "effects"
    dirs = sorted(p for p in eroot.glob("*") if p.is_dir()) if eroot.is_dir() else []
    if not dirs:
        E("effects-none", None, None, "no effects/<id>/ folders found")
    if "effects" in suite:
        listed, found = list(suite["effects"]), [d.name for d in dirs]
        for n in sorted(set(listed) - set(found)):
            E("effect-folder", "suite.json", None, f"'effects' lists '{n}' but effects/{n}/ does not exist")
        for n in sorted(set(found) - set(listed)):
            E("effect-unlisted", "suite.json", None, f"effects/{n}/ exists but is missing from suite.json 'effects'")
    else:
        W("suite-effects", "suite.json", None, "no 'effects' list; add the ordered effect ids")
    typed = False
    model = {"format": "kfpack", "suite": suite, "effects": []}
    cats = set()
    for d in dirs:
        eff = _effect(d, suite.get("minAppVersion"), diags, linemaps)
        if eff:
            model["effects"].append(eff)
            typed |= any("type" in p for p in eff["meta"].get("parameters", []))
            cats.add(eff["meta"].get("category"))
    if typed and "minAppVersion" not in suite:
        W("suite-minapp", "suite.json", None, "typed params used: set minAppVersion (1.2.4 typed, 1.4.9 for passes/"
                                              "expandBounds/usesNativeMotionBlur/COLOR)")
    if "category" in suite and cats and cats != {suite["category"]}:
        W("suite-category", "suite.json", None, f"suite category '{suite['category']}' differs from effect categories "
                                                f"{sorted(c for c in cats if c)} (SKILL.md 0.5: they must be equal)")
    model["files"] = ["suite.json"] + [f for e in model["effects"] for f in e["files"]]
    return model


def _effect(d, suite_min, diags, linemaps):
    E, W = diags.error, diags.warn
    fid = d.name
    tag = f"effects/{fid}/effect.json"
    if not (d / "effect.json").exists():
        E("effect-missing", tag, None, "effect.json missing")
        return None
    meta = load_json_strict(d / "effect.json", diags, tag)
    if not isinstance(meta, dict):
        return None
    for k in ("id", "name", "category", "parameters"):
        if k not in meta:
            E("effect-field", tag, None, f"missing '{k}'")
    if "params" in meta:
        E("kfplug-field", tag, None, "'params' is a .kfplug field; a .kfpack effect uses 'parameters' with 'key'")
    if meta.get("id") != fid:
        E("effect-id", tag, None, f"id '{meta.get('id')}' must equal the folder name '{fid}'")
    if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*", fid):
        E("effect-id", tag, None, "id must be letters/digits/underscore starting with a letter")
    if meta.get("category") not in CATEGORIES:
        W("effect-category", tag, None, f"category '{meta.get('category')}' is not built in (a custom word worked in "
                                        "the Amethyst pack, untested elsewhere)")
    files = ["shader.glsl"]
    if "passes" in meta:
        ps = meta["passes"]
        if not (isinstance(ps, list) and len(ps) >= 2 and all(isinstance(x, str) and x.endswith(".glsl") for x in ps)):
            E("passes", tag, None, "'passes' must be a list of 2+ .glsl file names (strings) in a .kfpack")
        else:
            files = ps
            if len(set(ps)) != len(ps):
                E("passes", tag, None, "'passes' lists the same file twice")
    if "expandBounds" in meta:
        eb = meta["expandBounds"]
        if not is_num(eb) or eb < 0:
            E("expandbounds", tag, None, "expandBounds must be a number >= 0 (0.3 = 30% padding)")
        elif eb > 1:
            W("expandbounds", tag, None, f"expandBounds {eb} is over 1.0; expensive and rarely needed")
    if "usesNativeMotionBlur" in meta and not isinstance(meta["usesNativeMotionBlur"], bool):
        E("nativemotion", tag, None, "usesNativeMotionBlur must be true or false")
    if any(f in meta for f in NEW_FEATURES) and suite_min is not None and _ver(suite_min) < (1, 4, 9):
        W("suite-minapp", tag, None, f"uses 1.4.9 fields but suite minAppVersion is {suite_min}; set '1.4.9'")
    keys, ptypes = [], {}
    for p in meta.get("parameters", []):
        k = p.get("key", "")
        keys.append(k)
        t = p.get("type", "SCALAR")
        ptypes[k] = t
        need = ("key", "label", "default") if t == "COLOR" else ("key", "label", "default", "min", "max", "step")
        for f in need:
            if f not in p:
                E("param-field", tag, None, f"param '{k}' missing '{f}'")
        if "id" in p:
            E("kfplug-field", tag, None, f"param '{k}' uses 'id' (kfplug); a .kfpack param uses 'key'")
        if not re.fullmatch(r"[a-z][A-Za-z0-9]*", str(k)):
            E("param-key", tag, None, f"param key '{k}' must be camelCase starting lowercase")
        if t not in PARAM_TYPES:
            W("param-type", tag, None, f"param '{k}' has unseen type '{t}' (seen: {sorted(PARAM_TYPES)})")
        if len(str(p.get("label", ""))) > 40:
            W("param-label", tag, None, f"label of '{k}' is over 40 characters; the app may cut it off")
        if t == "COLOR":
            if not re.fullmatch(r"#[0-9A-Fa-f]{6}", str(p.get("default", ""))):
                E("param-color", tag, None, f"COLOR '{k}' default must be '#RRGGBB'")
            continue
        if t == "CHOICE":
            o = p.get("options")
            if not (isinstance(o, list) and len(o) >= 2 and all(isinstance(x, str) for x in o)):
                E("param-options", tag, None, f"CHOICE '{k}' needs an 'options' list of 2+ strings")
            elif not (p.get("min") == 0 and p.get("max") == len(o) - 1 and p.get("step") == 1
                      and isinstance(p.get("default"), (int, float)) and p["default"] == int(p["default"])):
                E("param-options", tag, None, f"CHOICE '{k}' needs min 0, max {len(o) - 1}, step 1, whole-number default")
        elif "options" in p:
            E("param-options", tag, None, "only CHOICE params take 'options'")
        if t == "BOOL":
            if not (p.get("min") == 0 and p.get("max") == 1 and p.get("default") in (0, 1)):
                E("param-bool", tag, None, f"BOOL '{k}' needs min 0, max 1, default 0 or 1")
        if all(f in p for f in ("min", "max", "default", "step")):
            if not all(is_num(p[f]) for f in ("default", "min", "max", "step")):
                E("param-range", tag, None, f"param '{k}': default/min/max/step must be plain numbers")
            else:
                if not p["min"] < p["max"]:
                    E("param-range", tag, None, f"param '{k}': min must be < max")
                if not p["min"] <= p["default"] <= p["max"]:
                    E("param-range", tag, None, f"param '{k}': default {p['default']} outside {p['min']}..{p['max']}")
                if p["step"] <= 0:
                    E("param-range", tag, None, f"param '{k}': step must be > 0")
    if len(keys) != len(set(keys)):
        E("param-dup", tag, None, "duplicate parameter keys")
    if meta.get("usesNativeMotionBlur") is True and not {"motionBlur", "trailLength"} <= set(keys):
        W("nativemotion", tag, None, "usesNativeMotionBlur is true; the official pattern also has 'motionBlur' (BOOL) "
                                     "and 'trailLength' sliders")
    wanted = {uname(k): ("vec3" if ptypes.get(k) == "COLOR" else "float") for k in keys if k}
    declared_union, shaders, outfiles = {}, [], ["effects/%s/effect.json" % fid]
    for fn in files:
        path = d / fn
        rel = f"effects/{fid}/{fn}"
        if not path.is_file():
            E("shader-missing", rel, None, f"{fn} missing")
            continue
        src = path.read_text(encoding="utf-8")
        decl = _shader(rel, src, linemaps.get(rel), diags)
        for u, t in sorted(decl.items()):
            if u in BUILTIN:
                if BUILTIN[u] != t:
                    E("uniform-type", rel, None, f"{u} must be '{BUILTIN[u]}', found '{t}'")
                continue
            if u not in wanted:
                E("uniform-unbound", rel, None, f"shader declares {u} but no parameter has key '{u[1].lower() + u[2:]}'")
            elif wanted[u] != t:
                E("uniform-type", rel, None, f"{u} must be 'uniform {wanted[u]}', found '{t}'")
        declared_union.update(decl)
        shaders.append(rel)
        outfiles.append(rel)
    if shaders and len(shaders) == len(files):
        for k in keys:
            if k and uname(k) not in declared_union:
                E("param-unused", tag, None, f"parameter '{k}' needs 'uniform {wanted[uname(k)]} {uname(k)};' in "
                                             f"{'at least one pass' if len(files) > 1 else 'the shader'}")
    return {"id": fid, "meta": meta, "files": outfiles, "shaders": shaders}


def _shader(rel, src, linemap, diags):
    E, W = diags.error, diags.warn
    code = mask_comments(src)
    if "GL_FRAGMENT_PRECISION_HIGH" not in src or "precision mediump float" not in src:
        E("shader-header", rel, None, "missing the 5-line precision header (#ifdef GL_FRAGMENT_PRECISION_HIGH ...)")
    if re.search(r"#\s*version", code):
        E("shader-directive", rel, None, "remove #version (GLSL ES 1.00 style)")
    if re.search(r"\btexture\s*\(", code):
        E("shader-texture", rel, None, "use texture2D(), not texture()")
    if "gl_FragColor" not in code:
        E("shader-output", rel, None, "never writes gl_FragColor")
    if "texture2D" not in code:
        W("shader-texture", rel, None, "no texture2D call (fine only for Generator effects)")
    if not re.search(r"uniform\s+(?:\w+\s+)?sampler2D\s+uTexture\s*;", code):
        E("shader-uniform", rel, None, "missing 'uniform sampler2D uTexture;'")
    if not re.search(r"varying\s+(?:\w+\s+)?vec2\s+vTex\s*;", code):
        E("shader-varying", rel, None, "missing 'varying vec2 vTex;'")
    for typ, name, line in parse_varyings(code):
        if name != "vTex":
            E("varying-unknown", rel, line, f"varying '{name}' is not supplied in a .kfpack (only vTex)")
    if code.count("{") != code.count("}") or code.count("(") != code.count(")"):
        E("shader-balance", rel, None, "unbalanced braces or parentheses")
    ups = parse_uniforms(code)
    for typ, name, line in ups:
        if name == "uTexelSize" and typ != "vec2":
            E("uniform-type", rel, line, "uTexelSize must be vec2")
    if "uTexelSize" in code and "uTexelSize" not in {n for _, n, _ in ups}:
        E("shader-uniform", rel, None, "uses uTexelSize without 'uniform vec2 uTexelSize;'")
    return {n: t for t, n, _ in ups if t in ("float", "vec2", "vec3", "sampler2D")}
