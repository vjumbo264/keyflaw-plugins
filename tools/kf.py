#!/usr/bin/env python3
"""kf.py - the one command for the keyflaw-plugins repo (Python 3.9+, stdlib only).

  python3 tools/kf.py new <name> [--format kfplug|kfpack]   scaffold packs/<category>/<name>/
  python3 tools/kf.py validate [PACK ...] [--no-lint]       structure + portability lint (default: every pack)
  python3 tools/kf.py build PACK [-o dist]                  validate, lint, then write dist/<id>-<version>.kfplug|kfpack
  python3 tools/kf.py sim [PACK ...] [options]              headless render on test images (needs node + xvfb; see AGENTS.md)
  python3 tools/kf.py index                                 regenerate README.md
  python3 tools/kf.py release-check PACK                    rules a release must satisfy (used by the release workflow)
  python3 tools/kf.py release-notes PACK                    release notes markdown
  python3 tools/kf.py list                                  packs, formats, versions
Exit code is non-zero on any ERROR, with a message naming rule, file:line and the fix.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kflib import index as kfindex, packer, release
from kflib.categories import load_categories  # noqa: E402
from kflib.common import REPO, Diags, discover_packs  # noqa: E402
from kflib.scaffold import scaffold  # noqa: E402

BUILD = REPO / "build"


def show(diags, label):
    for item in diags.items:
        print(Diags.fmt(item))
    print(f"{label}: {len(diags.errors)} error(s), {len(diags.warnings)} warning(s)")


def packs_from(args):
    ps = discover_packs(args.packs or None)
    if not ps:
        print("no packs found under packs/ (create one: python3 tools/kf.py new <name>)")
    return ps


def cmd_new(a):
    d = scaffold(a.name, a.format, a.id, a.effect, a.author, a.title, a.category)
    print(f"created {d.relative_to(REPO)}/  (format {a.format})")
    print("next: edit source/, then  python3 tools/kf.py validate " + a.name)
    return 0


def cmd_validate(a):
    rc = 0
    for p in packs_from(a):
        _, d = packer.check_pack(p, BUILD / "stage" / p.name, do_lint=not a.no_lint)
        show(d, f"{p.name}")
        rc |= 1 if d.errors else 0
    return rc


def cmd_build(a):
    rc = 0
    for p in packs_from(a):
        out, d = packer.build_pack(p, a.out, BUILD / "stage" / p.name)
        show(d, p.name)
        if out:
            print(f"OK wrote {out} ({out.stat().st_size} bytes)")
        else:
            print("NOT written (fix the errors above)")
            rc = 1
    return rc


def sim_one(p, a):
    stage = BUILD / "stage" / p.name
    if not a.skip_validate:
        model, d = packer.check_pack(p, stage)
        show(d, f"{p.name} validate")
        if d.errors:
            return 1
    else:
        p.stage(stage)
    out = Path(a.out) / p.name
    if out.exists():
        shutil.rmtree(out)
    node = shutil.which("node")
    if not node:
        print("ERROR [sim-env] node is required for the simulator (Node 18+); install it or run the CI workflow")
        return 2
    sim_dir = REPO / "tools" / "sim"
    if not (sim_dir / "node_modules" / "gl").exists():
        print("simulator dependencies missing; run: (cd tools/sim && npm ci)   [CI does this automatically]")
        return 2
    cmd = [node, str(sim_dir / "run.js"), "--pack", str(p.dir), "--stage", str(stage), "--out", str(out),
           "--pack-name", p.name, "--source-hash", p.source_hash(), "--kind", p.kind or "kfplug"]
    for flag, on in (("--approve", a.approve), ("--require-references", a.require_references)):
        if on:
            cmd.append(flag)
    if not os.environ.get("DISPLAY") and shutil.which("xvfb-run"):
        cmd = ["xvfb-run", "-a", "-s", "-screen 0 1280x720x24"] + cmd
    rc = subprocess.run(cmd).returncode
    if a.update_screenshots and (out / "report.json").exists():
        dest = p.dir / "screenshots"
        dest.mkdir(exist_ok=True)
        for old in dest.glob("*"):
            if old.name != ".gitkeep":
                old.unlink()
        for f in out.iterdir():
            if f.is_file() and f.suffix in (".png", ".gif", ".json", ".md"):
                shutil.copy2(f, dest / f.name)
        print(f"copied screenshots + report to {dest.relative_to(REPO)}/")
    return rc


def cmd_sim(a):
    rc = 0
    for p in packs_from(a):
        rc |= sim_one(p, a)
    return rc


def cmd_index(a):
    if a.check:
        stale = kfindex.check_index()
        for path in stale:
            print(f"stale or missing: {path.relative_to(REPO)}")
        return int(bool(stale))
    path = kfindex.write_index()
    print(f"wrote {path.relative_to(REPO)}")
    return 0


def _report(p):
    f = p.dir / "screenshots" / "report.json"
    try:
        return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None
    except Exception:
        return None


def cmd_release_check(a):
    p = discover_packs([a.pack])[0]
    model, d = packer.check_pack(p, BUILD / "stage" / p.name)
    if model:
        rep = None
        if a.report:
            rep = json.loads(Path(a.report).read_text(encoding="utf-8"))
        else:
            rep = _report(p)
        release.release_check(p, model, rep, d, check_remote=not a.offline)
    show(d, f"{p.name} release-check")
    if not d.errors and model:
        print("tag:", release.tag_for(p, p.meta()["version"]))
        print("asset:", packer.asset_name(p, model))
    return 1 if d.errors else 0


def cmd_release_notes(a):
    p = discover_packs([a.pack])[0]
    model, d = packer.check_pack(p, BUILD / "stage" / p.name)
    if d.errors:
        show(d, p.name)
        return 1
    print(release.release_notes(p, model, _report(p), packer.asset_name(p, model), kfindex.REPO_SLUG))
    return 0


def cmd_list(a):
    for p in discover_packs():
        m = p.meta()
        print(f"{p.name:24} {p.kind or '?':7} v{m['version']}  id={m['id']}")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("new")
    s.add_argument("name")
    s.add_argument("--format", choices=["kfplug", "kfpack"], default="kfplug")
    s.add_argument("--id")
    s.add_argument("--effect")
    s.add_argument("--author", default="MOTIONSALT")
    s.add_argument("--title")
    s.add_argument("--category", choices=[k for k, v in load_categories().items() if v["keyflaw"]], required=True)
    s.set_defaults(fn=cmd_new)
    for name, fn in (("validate", cmd_validate), ("build", cmd_build), ("sim", cmd_sim)):
        s = sub.add_parser(name)
        s.add_argument("packs", nargs="*")
        s.set_defaults(fn=fn)
        if name == "validate":
            s.add_argument("--no-lint", action="store_true")
        if name == "build":
            s.add_argument("-o", "--out", default=str(REPO / "dist"))
        if name == "sim":
            s.add_argument("--out", default=str(REPO / "sim-out"))
            s.add_argument("--approve", action="store_true", help="store current renders as approved references")
            s.add_argument("--require-references", action="store_true")
            s.add_argument("--update-screenshots", action="store_true", help="copy results into packs/<category>/<name>/screenshots/")
            s.add_argument("--skip-validate", action="store_true", help="(self-tests) do not validate/lint first")
    s = sub.add_parser("index")
    s.add_argument("--check", action="store_true", help="check tracked indexes and metadata without updating them")
    s.set_defaults(fn=cmd_index)
    s = sub.add_parser("release-check")
    s.add_argument("pack")
    s.add_argument("--report")
    s.add_argument("--offline", action="store_true")
    s.set_defaults(fn=cmd_release_check)
    s = sub.add_parser("release-notes")
    s.add_argument("pack")
    s.set_defaults(fn=cmd_release_notes)
    sub.add_parser("list").set_defaults(fn=cmd_list)
    a = ap.parse_args(argv)
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
