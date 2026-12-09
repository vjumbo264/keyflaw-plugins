"""Release helpers: tags, version rules, release notes. Releases are immutable: one tag per pack version."""
import json
import re
import subprocess

from .common import REPO, Diags


def ver(s):
    try:
        return tuple(int(x) for x in str(s).split("."))
    except ValueError:
        return (0,)


def git(*args, check=False):
    r = subprocess.run(["git", "-C", str(REPO), *args], capture_output=True, text=True)
    if check and r.returncode:
        raise RuntimeError(r.stderr)
    return r.stdout if r.returncode == 0 else ""


def tag_for(pack, version):
    return f"{pack.name}-v{version}"


def pack_tags(pack):
    """[(version, tag)] sorted ascending for this pack, from local tags."""
    out = []
    for t in git("tag", "--list", f"{pack.name}-v*").split():
        m = re.fullmatch(re.escape(pack.name) + r"-v(\d+\.\d+\.\d+)", t)
        if m:
            out.append((m.group(1), t))
    return sorted(out, key=lambda x: ver(x[0]))


def remote_has_tag(tag):
    r = subprocess.run(["git", "-C", str(REPO), "ls-remote", "--tags", "origin", f"refs/tags/{tag}"],
                       capture_output=True, text=True)
    return r.returncode == 0 and tag in r.stdout


def changelog_section(pack, version):
    p = pack.dir / "CHANGELOG.md"
    if not p.exists():
        return None
    text = p.read_text(encoding="utf-8")
    m = re.search(r"^##\s*\[?" + re.escape(version) + r"\]?[^\n]*\n(.*?)(?=^##\s|\Z)", text, re.S | re.M)
    return m.group(1).strip() if m else None


def historical_manifest(pack, tag):
    paths = git("ls-tree", "-r", "--name-only", tag, "--", "packs/").splitlines()
    suffix = f"/{pack.name}/source/manifest.json"
    matches = [p for p in paths if p.endswith(suffix)]
    return git("show", f"{tag}:{matches[0]}") if len(matches) == 1 else ""


def historical_asset(pack, tag, version):
    """Name the asset from its own tagged metadata, not current format or pack ID."""
    paths = git("ls-tree", "-r", "--name-only", tag, "--", "packs/").splitlines()
    for filename, ext in (("manifest.json", "kfplug"), ("suite.json", "kfpack")):
        suffix = f"/{pack.name}/source/{filename}"
        matches = [p for p in paths if p.endswith(suffix)]
        if len(matches) == 1:
            raw = git("show", f"{tag}:{matches[0]}")
            try:
                meta = json.loads(raw)
                if meta.get("id") and meta.get("version") == version:
                    return f"{meta['id']}-{version}.{ext}"
            except (ValueError, TypeError):
                pass
    return None


def release_check(pack, model, report, diags=None, check_remote=True):
    """Rules every release must satisfy. Returns Diags."""
    diags = diags or Diags()
    E = diags.error
    meta = pack.meta()
    version = meta["version"]
    tag = tag_for(pack, version)
    if not version or not re.fullmatch(r"\d+\.\d+\.\d+", str(version)):
        E("release-version", None, None, f"version '{version}' must be MAJOR.MINOR.PATCH")
        return diags
    tags = pack_tags(pack)
    if tag in [t for _, t in tags] or (check_remote and remote_has_tag(tag)):
        E("release-exists", tag, None, f"tag {tag} already exists. Releases are never overwritten: raise 'version' "
                                       "(and 'versionCode' for a .kfplug) in source/, add a CHANGELOG entry, retry.")
    higher = [v for v, _ in tags if ver(v) >= ver(version)]
    if higher:
        E("release-version", None, None, f"version {version} is not greater than released {max(higher, key=ver)}")
    if pack.kind == "kfplug" and tags:
        prev = historical_manifest(pack, tags[-1][1])
        if not prev:
            prev = None  # earlier release was a .kfpack (suite.json, no versionCode): new plugin id, nothing to compare
        try:
            pvc = json.loads(prev).get("versionCode") if prev else None
        except Exception:
            pvc = None
        if prev is None:
            pass
        elif not isinstance(pvc, int):
            E("release-versioncode", None, None, f"cannot establish previous versionCode from {tags[-1][1]}")
        elif not (isinstance(meta["versionCode"], int) and meta["versionCode"] > pvc):
            E("release-versioncode", None, None, f"versionCode must be greater than {pvc} (released in {tags[-1][1]}); "
                                                 "Keyflow refuses an install with a lower or equal code")
    if not changelog_section(pack, version):
        E("release-changelog", f"{pack.repo_path}/CHANGELOG.md", None,
          f"no '## {version}' section; describe what changed")
    if not report:
        E("release-sim", None, None, "no simulation report; run: python3 tools/kf.py sim " + pack.name)
    else:
        if report.get("result") != "passed":
            E("release-sim", None, None, "simulation did not pass (see report); fix before releasing")
        if report.get("version") != version or report.get("source_hash") != pack.source_hash():
            E("release-sim", None, None, "simulation report is stale (source or version changed); re-run the simulator")
        if report.get("references_missing"):
            E("release-references", None, None, "approved references are missing for: " +
              ", ".join(report["references_missing"]) + ". Review the screenshots, then run the simulate workflow "
              "with approve=true (or: python3 tools/kf.py sim --approve " + pack.name + ")")
    return diags


def release_notes(pack, model, report, asset, repo_slug):
    meta = pack.meta()
    names = [e["meta"].get("name", e["id"]) for e in model["effects"]]
    sec = changelog_section(pack, meta["version"]) or ""
    status = "Passed simulation (headless GLSL ES 1.00 render on GitHub Actions). **Not yet confirmed on a phone.**"
    return (f"# {meta['name']} {meta['version']}\n\n{sec}\n\n**Effects:** {', '.join(names)}\n\n"
            f"**Status:** {status}\n\n"
            f"**Import:** download `{asset}` on your phone, then in Keyflaw import it "
            f"({'Settings > Plugins > Install from file' if pack.kind == 'kfplug' else 'add the pack'}).\n\n"
            f"Source: `{pack.repo_path}/` in {repo_slug}. This release is immutable; later changes get a new tag.\n")
