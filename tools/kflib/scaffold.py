"""`kf.py new`: scaffold packs/<category>/<name>/ with a lint-clean example effect, README, CHANGELOG, test config."""
import json
import re

from .common import PACKS_DIR
from .categories import load_categories

SHADER_PLUG = """#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

//@include shared/premul.glsl

uniform sampler2D uTexture;
varying vec2 vTex;

uniform float uAmount;
uniform float uWarmth;

void main() {
    vec4 c = texture2D(uTexture, clamp(vTex, 0.0, 1.0));
    vec3 rgb = kfUnpremul(c);
    vec3 warm = rgb * vec3(1.0 + 0.25 * uWarmth, 1.0, 1.0 - 0.25 * uWarmth);
    rgb = mix(rgb, warm, clamp(uAmount, 0.0, 1.0));
    gl_FragColor = kfPremul(rgb, c.a);
}
"""

SHADER_PACK = SHADER_PLUG.replace("uniform float uAmount;\nuniform float uWarmth;",
                                  "uniform float uAmount;\nuniform float uWarmth;")

README = """# {title}

{description}

- Format: `.{ext}` ({fmt_note})
- Pack id: `{pack_id}`
- Effects: {effects}

## Notes for agents
Read `/AGENTS.md` first. Edit only files under `source/`, `test.json`, `README.md`, `CHANGELOG.md`.
Never edit `screenshots/`, `references/` or `STATUS.json` by hand (see AGENTS.md).

## Import (Android)
Download the `.{ext}` from the Releases page (each version has its own tag `{name}-v<version>`), then in Keyflaw
import it ({import_hint}).
"""

CHANGELOG = """# Changelog

## {version}
- Initial version: `{effect}` scaffold from `kf.py new`.
"""

TEST_JSON = {
    "stillTime": 0.5,
    "layerDuration": 2.0,
    "tolerance": {"mean": 2.0, "fraction": 0.005},
    "allowBlank": [],
    "effects": {}
}


def scaffold(name, fmt="kfplug", pack_id=None, effect=None, author="MOTIONSALT", title=None, category="color-and-light"):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,40}", name):
        raise SystemExit("pack name must be lowercase letters, digits and '-' (e.g. glitch-pack)")
    categories = load_categories()
    if category not in categories or categories[category]["keyflaw"] is None:
        raise SystemExit(f"Unknown or non-importable category: {category!r}")
    mapped = categories[category]["keyflaw"]
    d = PACKS_DIR / category / name
    if d.exists() or (PACKS_DIR / name).exists() or any(PACKS_DIR.glob(f"*/{name}/source")):
        raise SystemExit(f"Pack slug {name!r} already exists; never overwrite or reuse a slug")
    title = title or name.replace("-", " ").title()
    slug = name.replace("-", "_")
    if fmt == "kfplug":
        pack_id = pack_id or f"{author.lower()}.{name}".replace("_", "-")
        effect = effect or slug[:32]
        if not re.fullmatch(r"[a-z0-9_-]{1,32}", effect):
            raise SystemExit("--effect must be lowercase [a-z0-9_-], max 32 chars")
        files = {
            "source/manifest.json": {"format": 1, "api": 1, "id": pack_id, "name": title, "version": "0.1.0",
                                     "versionCode": 1, "author": author, "description": f"{title} effects.",
                                     "license": "CC0-1.0", "effects": [effect]},
            f"source/effects/{effect}/effect.json": {
                "id": effect, "name": title, "category": mapped,
                "params": [
                    {"id": "amount", "label": "Amount", "type": "scalar", "default": 0, "min": 0, "max": 1,
                     "displayScale": 100},
                    {"id": "warmth", "label": "Warmth", "type": "scalar", "default": 0, "min": -1, "max": 1,
                     "displayScale": 100}],
                "presets": [{"id": "subtle", "label": "Subtle", "values": {"amount": 0.4, "warmth": 0.4}},
                            {"id": "strong", "label": "Strong", "values": {"amount": 1, "warmth": 1}}],
                "newInstanceValues": {"amount": 0.6, "warmth": 0.5},
                "thumbnailValues": {"amount": 1, "warmth": 0.8},
                "passes": [{"shader": "pass0.frag"}]},
        }
        shader = {f"source/effects/{effect}/pass0.frag": SHADER_PLUG}
        ext, fmt_note, hint = "kfplug", "official plugin api 1", "Settings > Plugins > Install from file"
    else:
        pack_id = pack_id or f"com.{author.lower()}.{name.replace('-', '')}"
        effect = effect or f"MS_{slug}"
        files = {
            "source/suite.json": {"id": pack_id, "name": title, "category": mapped, "author": author,
                                  "version": "0.1.0", "minAppVersion": "1.2.4",
                                  "description": f"{title} effects.", "effects": [effect]},
            f"source/effects/{effect}/effect.json": {
                "id": effect, "name": title, "category": mapped,
                "parameters": [
                    {"key": "amount", "label": "Amount", "type": "SCALAR", "default": 0.6, "min": 0.0, "max": 1.0,
                     "step": 0.01},
                    {"key": "warmth", "label": "Warmth", "type": "SCALAR", "default": 0.5, "min": -1.0, "max": 1.0,
                     "step": 0.01}]},
        }
        shader = {f"source/effects/{effect}/shader.glsl": SHADER_PACK}
        ext, fmt_note, hint = "kfpack", "suite format", "add/import the pack file"
    for rel, obj in files.items():
        p = d / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(obj, indent=2) + "\n", encoding="utf-8")
    for rel, text in shader.items():
        (d / rel).write_text(text, encoding="utf-8")
    (d / "README.md").write_text(README.format(title=title, description=f"{title}: describe the look here.", ext=ext,
                                               fmt_note=fmt_note, pack_id=pack_id, effects=f"`{effect}`", name=name,
                                               import_hint=hint), encoding="utf-8")
    (d / "CHANGELOG.md").write_text(CHANGELOG.format(version="0.1.0", effect=effect), encoding="utf-8")
    (d / "test.json").write_text(json.dumps(TEST_JSON, indent=2) + "\n", encoding="utf-8")
    (d / "STATUS.json").write_text(json.dumps({"confirmed_on_phone": None,
                                               "note": "Only the owner (Victor / MOTIONSALT) sets this, e.g. "
                                                       "{\"version\": \"1.0.0\", \"date\": \"2026-12-31\"}."},
                                              indent=2) + "\n", encoding="utf-8")
    (d / "screenshots").mkdir()
    (d / "references").mkdir()
    (d / "screenshots" / ".gitkeep").write_text("")
    (d / "references" / ".gitkeep").write_text("")
    (d / "pack.json").write_text(json.dumps({"name": title, "category": category, "version": "0.1.0",
                                             "effects": [effect], "formats": [ext], "status": "needs simulation"},
                                            ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return d
