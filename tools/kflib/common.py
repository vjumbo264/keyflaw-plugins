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
    """A directory packs/<name>/ whose source/ holds manifest.json (kfplug) or suite.json (kfpack)."""

    def __init__(self, path):
        self.dir = Path(path).resolve()
        self.name = self.dir.name
        self.source = self.dir / "source"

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
        """Hash of everything that affects simulation output: source tree, test.json, expanded shared files, sim version."""
        h = hashlib.sha256()
        files = sorted(p for p in self.source.rglob("*") if p.is_file())
        for p in files:
            h.update(p.relative_to(self.source).as_posix().encode())
            h.update(b"\0")
            h.update(p.read_bytes())
            h.update(b"\0")
            if p.suffix in (".frag", ".glsl"):
                for line in p.read_text(encoding="utf-8", errors="replace").split("\n"):
                    m = INCLUDE_RE.match(line)
                    if m and (REPO / m.group(1)).is_file():
                        h.update((REPO / m.group(1)).read_bytes())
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
    """Return Pack objects. names: list of pack names or paths; None = every packs/*/ with a source/ folder."""
    if names:
        out = []
        for n in names:
            p = Path(n)
            if not p.exists():
                p = PACKS_DIR / n
            out.append(Pack(p))
        return out
    return [Pack(p) for p in sorted(PACKS_DIR.iterdir()) if p.is_dir() and (p / "source").is_dir()]
