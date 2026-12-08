"""Shared helpers: diagnostics, strict JSON loading, pack discovery, staging (include expansion)."""
import hashlib
import json
import re
import shutil
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
PACKS_DIR = REPO / "packs"
SHARED_DIR = REPO / "shared"
MAX_INCLUDE_DEPTH = 3
INCLUDE_RE = re.compile(r"^[ \t]*//@include[ \t]+(\S+)[ \t]*$")


class Diags:
    """Collects ERROR / WARN lines. `rule` is a short stable id agents can grep for."""

    def __init__(self):
        self.items = []

    def add(self, level, rule, file, line, msg):
        self.items.append((level, rule, file, line, msg))

    def error(self, rule, file, line, msg):
        self.add("ERROR", rule, file, line, msg)

    def warn(self, rule, file, line, msg):
        self.add("WARN", rule, file, line, msg)

    @property
    def errors(self):
        return [i for i in self.items if i[0] == "ERROR"]

    @property
    def warnings(self):
        return [i for i in self.items if i[0] == "WARN"]

    def extend(self, other):
        self.items.extend(other.items)

    @staticmethod
    def fmt(item):
        level, rule, file, line, msg = item
        loc = f"{file}:{line}" if file and line else (file or "")
        return f"{level:5} [{rule}] {loc}  {msg}" if loc else f"{level:5} [{rule}]  {msg}"

    def render(self):
        return "\n".join(self.fmt(i) for i in self.items)


def load_json_strict(path, diags, tag=None):
    """Load JSON refusing duplicate keys; JSON errors report file:line:col. Returns None on failure."""
    tag = tag or str(path)
    try:
        text = Path(path).read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as ex:
        diags.error("json-read", tag, None, f"cannot read file: {ex}")
        return None

    def no_dups(pairs):
        d = {}
        for k, v in pairs:
            if k in d:
                diags.error("json-duplicate-key", tag, None, f"duplicate key '{k}' (strict JSON reader refuses it)")
            d[k] = v
        return d

    try:
        return json.loads(text, object_pairs_hook=no_dups)
    except json.JSONDecodeError as ex:
        diags.error("json-syntax", tag, ex.lineno,
                    f"invalid JSON: {ex.msg} (col {ex.colno}). No comments, no trailing commas, double quotes only.")
    return None


def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def uname(param_id):
    """Uniform name for a param id: 'u' + id with only the first letter uppercased."""
    return "u" + param_id[0].upper() + param_id[1:]


# ---------- include expansion ----------

def expand_includes(path, repo=REPO, _depth=0, _stack=()):
    """Expand `//@include shared/x.glsl` lines. Returns (text, linemap) where linemap[i] = (file, line) of output line i+1."""
    path = Path(path)
    out, lmap = [], []
    try:
        lines = path.read_text(encoding="utf-8").split("\n")
    except (OSError, UnicodeDecodeError) as ex:
        raise IncludeError(f"{path}: cannot read ({ex})")
    try:
        shown = path.resolve().relative_to(repo).as_posix()
    except ValueError:
        shown = path.name
    for n, line in enumerate(lines, 1):
        m = INCLUDE_RE.match(line)
        if not m:
            out.append(line)
            lmap.append((shown, n))
            continue
        rel = m.group(1)
        target = (repo / rel).resolve()
        if _depth >= MAX_INCLUDE_DEPTH:
            raise IncludeError(f"{shown}:{n}: includes nested deeper than {MAX_INCLUDE_DEPTH}")
        if not rel.startswith("shared/") or ".." in rel or not target.is_file() \
                or SHARED_DIR.resolve() not in target.parents:
            raise IncludeError(f"{shown}:{n}: //@include must name an existing file under shared/ (got '{rel}')")
        if target in _stack:
            raise IncludeError(f"{shown}:{n}: circular include of {rel}")
        sub, submap = expand_includes(target, repo, _depth + 1, _stack + (path.resolve(),))
        out.extend(sub.split("\n"))
        lmap.extend(submap)
    return "\n".join(out), lmap


class IncludeError(Exception):
    pass


# ---------- packs ----------

class Pack:
    """A directory packs/<category>/<name>/ whose source/ holds manifest.json (kfplug) or suite.json (kfpack)."""

    def __init__(self, path):
        self.dir = Path(path).resolve()
        self.name = self.dir.name
        self.source = self.dir / "source"

    @property
    def repo_path(self):
        return self.dir.relative_to(REPO).as_posix() if REPO in self.dir.parents else f"packs/{self.name}"

    @property
    def kind(self):
        if (self.source / "manifest.json").exists():
            return "kfplug"
        if (self.source / "suite.json").exists():
            return "kfpack"
        return None

    def meta(self):
        """Best-effort (id, version, versionCode, name) read without reporting diagnostics."""
        f = self.source / ("manifest.json" if self.kind == "kfplug" else "suite.json")
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except Exception:
            d = {}
        return {"id": d.get("id"), "version": d.get("version"), "versionCode": d.get("versionCode"),
                "name": d.get("name"), "description": d.get("description"), "author": d.get("author")}

    def source_hash(self):
        """Fingerprint the source tree, test config and transitive GLSL includes."""
        h = hashlib.sha256()

        def add_dependencies(text, depth=0):
            if depth >= MAX_INCLUDE_DEPTH:
                return
            for line in text.split("\n"):
                match = INCLUDE_RE.match(line)
                if not match or not match.group(1).startswith("shared/"):
                    continue
                include = (REPO / match.group(1)).resolve()
                if (REPO / "shared").resolve() in include.parents and include.is_file():
                    content = include.read_bytes()
                    h.update(content)
                    add_dependencies(content.decode("utf-8", errors="replace"), depth + 1)
        files = sorted(p for p in self.source.rglob("*") if p.is_file())
        for p in files:
            h.update(p.relative_to(self.source).as_posix().encode())
            h.update(b"\0")
            h.update(p.read_bytes())
            h.update(b"\0")
            if p.suffix in (".frag", ".glsl"):
                add_dependencies(p.read_text(encoding="utf-8", errors="replace"))
        t = self.dir / "test.json"
        if t.exists():
            h.update(b"test.json\0" + t.read_bytes())
        return h.hexdigest()[:16]

    def stage(self, dest):
        """Copy source/ to dest with includes expanded in .frag/.glsl. Returns linemaps {relpath: [(file,line)...]}."""
        dest = Path(dest)
        if dest.exists():
            shutil.rmtree(dest)
        dest.mkdir(parents=True)
        linemaps = {}
        for p in sorted(self.source.rglob("*")):
            rel = p.relative_to(self.source)
            if p.is_dir():
                (dest / rel).mkdir(parents=True, exist_ok=True)
            elif p.suffix in (".frag", ".glsl"):
                text, lmap = expand_includes(p)
                (dest / rel).parent.mkdir(parents=True, exist_ok=True)
                (dest / rel).write_text(text, encoding="utf-8")
                linemaps[rel.as_posix()] = lmap
            else:
                (dest / rel).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(p, dest / rel)
        return linemaps


def discover_packs(names=None):
    """Discover categorized packs; explicit existing paths also work for local fixtures."""
    if names is None:
        from .categories import load_categories
        categories = load_categories()
        packs = []
        for source in sorted(PACKS_DIR.glob("*/*/source")):
            path = source.parent
            if not source.is_dir():
                continue
            category = path.parent.name
            if category not in categories or categories[category]["keyflaw"] is None:
                raise SystemExit(f"{path}: pack is in an unknown or non-importable category")
            packs.append(Pack(path))
        for old in PACKS_DIR.glob("*/source"):
            if old.is_dir():
                raise SystemExit(f"{old.parent}: move this pack to packs/<category>/<name>/")
        seen = set()
        for p in packs:
            if p.name in seen:
                raise SystemExit(f"Duplicate pack slug {p.name!r}: slugs must be globally unique for tags")
            seen.add(p.name)
        return packs
    available = discover_packs()
    by_selector = {k: p for p in available for k in (p.name, p.repo_path, f"{p.dir.parent.name}/{p.name}")}
    out = []
    for n in names:
        if n in by_selector:
            out.append(by_selector[n])
        elif (Path(n) / "source").is_dir():
            out.append(Pack(n))
        else:
            raise SystemExit(f"Unknown pack: {n}")
    return out
