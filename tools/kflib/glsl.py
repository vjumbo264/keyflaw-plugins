"""Light-weight GLSL ES 1.00 text analysis (not a full parser): comment masking, loops, uniforms, arguments."""
import re

NUM_RE = re.compile(r"^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$")


def mask_comments(src):
    """Replace comments with spaces (keeping newlines) so offsets and line numbers stay valid."""
    def blank(m):
        return re.sub(r"[^\n]", " ", m.group(0))
    return re.sub(r"//[^\n]*|/\*.*?\*/", blank, src, flags=re.S)


def line_of(text, pos):
    return text.count("\n", 0, pos) + 1


def match_close(code, i, open_ch="(", close_ch=")"):
    """Index of the bracket matching code[i] (which must be open_ch), or -1."""
    depth = 0
    for j in range(i, len(code)):
        c = code[j]
        if c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return j
    return -1


def split_args(s):
    """Split a call's argument text at top-level commas."""
    args, depth, cur = [], 0, []
    for c in s:
        if c in "([":
            depth += 1
        elif c in ")]":
            depth -= 1
        if c == "," and depth == 0:
            args.append("".join(cur).strip())
            cur = []
        else:
            cur.append(c)
    if cur or args:
        args.append("".join(cur).strip())
    return args


def const_ints(code):
    """{name: value} for `const int NAME = <int>;`, resolving simple references to earlier consts."""
    out = {}
    for m in re.finditer(r"\bconst\s+int\s+(\w+)\s*=\s*([^;]+);", code):
        expr = m.group(2).strip()
        if re.fullmatch(r"\d+", expr):
            out[m.group(1)] = int(expr)
        elif expr in out:
            out[m.group(1)] = out[expr]
    return out


def const_floats(code):
    out = {}
    for m in re.finditer(r"\bconst\s+float\s+(\w+)\s*=\s*([^;]+);", code):
        expr = m.group(2).strip()
        if NUM_RE.match(expr):
            out[m.group(1)] = float(expr)
    return out


def parse_uniforms(code):
    """[(type, name, line)] for every uniform declaration; handles qualifiers (highp...) and `uniform float a, b;`."""
    res = []
    for m in re.finditer(r"\buniform\s+((?:(?:highp|mediump|lowp)\s+)?)(\w+)\s+([^;]+);", code):
        typ = m.group(2)
        line = line_of(code, m.start())
        for part in m.group(3).split(","):
            name = re.match(r"\s*(\w+)", part)
            if name:
                res.append((typ, name.group(1), line))
    return res


def parse_varyings(code):
    res = []
    for m in re.finditer(r"\bvarying\s+((?:(?:highp|mediump|lowp)\s+)?)(\w+)\s+([^;]+);", code):
        for part in m.group(3).split(","):
            name = re.match(r"\s*(\w+)", part)
            if name:
                res.append((m.group(2), name.group(1), line_of(code, m.start())))
    return res


class Loop:
    def __init__(self, pos, line, cond, bound, body_start, body_end, literal=False):
        self.pos, self.line, self.cond, self.bound = pos, line, cond, bound
        self.literal = literal  # True only when the bound is written as a number in the for(...) header
        self.body_start, self.body_end = body_start, body_end
        self.children = []

    def iterations(self):
        """Total iterations including nested loops (None when a bound is unknown)."""
        if self.bound is None:
            return None
        inner = 0
        for c in self.children:
            n = c.iterations()
            if n is None:
                return None
            inner += n
        return self.bound * max(1, inner)


def find_loops(code):
    """Find `for(...)` loops, resolving const int bounds. Returns top-level Loop objects with .children."""
    consts = const_ints(code)
    floats = const_floats(code)
    loops = []
    for m in re.finditer(r"\bfor\s*\(", code):
        open_i = m.end() - 1
        close_i = match_close(code, open_i)
        if close_i < 0:
            continue
        header = code[open_i + 1:close_i]
        parts = header.split(";")
        cond = parts[1].strip() if len(parts) >= 2 else ""
        bound = None
        literal = False
        cm = re.fullmatch(r"\w+\s*(<=|<|>=|>|!=)\s*(\w+(?:\.\d*)?)", cond)
        if cm:
            tok = cm.group(2)
            if re.fullmatch(r"\d+", tok):
                bound, literal = int(tok), True
            elif NUM_RE.match(tok):
                bound, literal = int(float(tok)), True
            elif tok in consts:
                bound = consts[tok]
            elif tok in floats:
                bound = int(floats[tok])
            if bound is not None and cm.group(1) == "<=":
                bound += 1
        j = close_i + 1
        while j < len(code) and code[j].isspace():
            j += 1
        if j < len(code) and code[j] == "{":
            end = match_close(code, j, "{", "}")
        else:
            end = code.find(";", j)
        end = len(code) - 1 if end < 0 else end
        loops.append(Loop(m.start(), line_of(code, m.start()), cond, bound, j, end, literal))
    # nest
    top = []
    for lp in loops:
        parent = None
        for other in loops:
            if other is not lp and other.body_start <= lp.pos <= other.body_end:
                if parent is None or other.body_start > parent.body_start:
                    parent = other
        (parent.children if parent else top).append(lp)
    return top, loops


def is_pos_literal(s):
    s = s.strip()
    return bool(NUM_RE.match(s)) and float(s) > 0.0
