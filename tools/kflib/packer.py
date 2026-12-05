"""Stage + validate + lint + zip a pack into a .kfplug / .kfpack. One entry point: build_pack()."""
import zipfile
from pathlib import Path

from . import kfpack, kfplug
from .common import Diags, IncludeError
from .lint import lint_shader

MAX_ZIP = 2 * 1024 * 1024


def check_pack(pack, stage_dir, diags=None, do_lint=True):
    """Stage `pack` into stage_dir, validate structure and lint every shader. Returns (model|None, diags)."""
    diags = diags or Diags()
    if pack.kind is None:
        diags.error("pack-kind", f"packs/{pack.name}/source", None,
                    "no manifest.json (kfplug) or suite.json (kfpack) in source/; run: python3 tools/kf.py new <name>")
        return None, diags
    try:
        linemaps = pack.stage(stage_dir)
    except IncludeError as ex:
        diags.error("include", f"packs/{pack.name}/source", None, str(ex))
        return None, diags
    mod = kfplug if pack.kind == "kfplug" else kfpack
    model = mod.validate(stage_dir, diags, linemaps)
    if model and do_lint:
        for eff in model["effects"]:
            for rel in eff["shaders"]:
                text = (Path(stage_dir) / rel).read_text(encoding="utf-8")
                lint_shader(rel, text, linemaps.get(rel), diags)
    return model, diags


def asset_name(pack, model):
    if pack.kind == "kfplug":
        return f"{model['manifest']['id']}-{model['manifest']['version']}.kfplug"
    return f"{model['suite']['id']}-{model['suite']['version']}.kfpack"


def build_pack(pack, out_dir, stage_dir):
    """Returns (out_path|None, diags). Nothing is written when there is any ERROR."""
    model, diags = check_pack(pack, stage_dir)
    if diags.errors or model is None:
        return None, diags
    out = Path(out_dir) / asset_name(pack, model)
    out.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(stage_dir)
    order = model["files"]
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for rel in order:
            info = zipfile.ZipInfo(rel, date_time=(2020, 1, 1, 0, 0, 0))   # fixed time: reproducible archives
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, (stage / rel).read_bytes())
    if out.stat().st_size > MAX_ZIP and pack.kind == "kfplug":
        out.unlink()
        diags.error("limit-zip", out.name, None, "zipped pack is over 2 MB")
        return None, diags
    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None
        names = z.namelist()
        assert "manifest.json" in names or "suite.json" in names
    return out, diags
