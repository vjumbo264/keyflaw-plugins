"""Portability lint for Keyflaw fragment shaders (GLSL ES 1.00). Pure text analysis, stdlib only.

Rules (ids are stable; suppress one line with `// kf-lint-ignore: <rule-id> <reason>` on that line or the line above):
  precision-highp   float precision must be highp (mediump only as the #else fallback of the standard header)
  hash-sin          no sin()-based hash noise (fract(sin(...)*big)); use shared/hash.glsl
  res-literal       no hard-coded resolution (1080, 1920, ...); use uTexelSize / uSrcTexelSize
  res-texel-literal no hard-coded texel size such as 1.0/512.0
  uv-offset-literal (warn) fixed UV offsets in texture fetches are resolution dependent
  div-guard         divisor must be a non-zero literal/const or guarded (max(x, eps), clamp, exp, ...)
  pow-guard         pow() base must be non-negative (max(x,0.0), abs, clamp, ...)
  sqrt-guard        sqrt() argument must be non-negative
  log-guard         log()/inversesqrt() argument must be strictly positive (max(x, eps))
  normalize-guard   normalize() argument must carry an epsilon or be guarded
  sample-guard      texture2D() coordinates must be in 0..1 (clamp / fract / mirror wrap) or plain vTex
  loop-bound        for-loop bound must be a NUMERIC LITERAL (Keyflaw rejects const int names on the phone)
  loop-cap          (warn) a single loop over 64 iterations; (error) any loop over 256
  loop-total        nested loops multiply to more than 256 iterations
  loop-while        while / do loops are refused by Keyflaw
"""
import re

from .glsl import (NUM_RE, find_loops, line_of, mask_comments, match_close, split_args,
                   const_floats, const_ints)

RULES = ["precision-highp", "hash-sin", "res-literal", "res-texel-literal", "uv-offset-literal", "div-guard",
         "pow-guard", "sqrt-guard", "log-guard", "normalize-guard", "sample-guard", "loop-bound", "loop-cap",
         "loop-total", "loop-while"]

HEADER_STD = re.compile(r"#\s*ifdef\s+GL_FRAGMENT_PRECISION_HIGH\s*\n\s*precision\s+highp\s+float\s*;\s*\n\s*#\s*else"
                        r"\s*\n\s*precision\s+mediump\s+float\s*;\s*\n\s*#\s*endif")
IGNORE_RE = re.compile(r"kf-lint-ignore:\s*([\w,\- ]+?)(?:\s+(\S.*))?$")
RES_LIT = re.compile(r"(?<![\w.])(1080|1920|2160|3840|1280|720|2560|1440)(?:\.0*)?(?![\w.])")
TEXEL_LIT = re.compile(r"(?<![\w.])1(?:\.0*)?\s*/\s*\d{3,}(?:\.\d*)?(?![\w.])")
GUARD_CALL_RE = re.compile(r"\b(?:clamp|fract)\s*\(|abs\s*\(\s*mod\s*\(|\b(?:kfMirror|mirror|wrap|safe)\w*\s*\(", re.I)


class Ctx:
    def __init__(self, code):
        self.code = code
        self.cf = const_floats(code)
        self.ci = const_ints(code)
        self._asg = {}

    def assignments(self, name):
        """[(pos, op, rhs)] for every assignment/declaration-with-init of `name`."""
        if name in self._asg:
            return self._asg[name]
        res = []
        for m in re.finditer(r"(?<![\w.])" + re.escape(name) + r"\s*(=(?!=)|\+=|-=|\*=|/=)\s*([^;]+);", self.code):
            res.append((m.start(), m.group(1), m.group(2).strip()))
        self._asg[name] = res
        return res


def _strip_parens(e):
    e = e.strip()
    while e.startswith("(") and match_close(e, 0) == len(e) - 1:
        e = e[1:-1].strip()
    return e


def _top_split(e, ch):
    parts, depth, cur = [], 0, []
    for i, c in enumerate(e):
        if c in "([":
            depth += 1
        elif c in ")]":
            depth -= 1
        if c == ch and depth == 0 and i > 0 and not (ch in "+-" and e[i - 1] in "eE*/(,+-" ):
            parts.append("".join(cur))
            cur = []
        else:
            cur.append(c)
    parts.append("".join(cur))
    return parts


def _call(e):
    m = re.fullmatch(r"(\w+)\s*\((.*)\)(\s*\.\w+)?", e, re.S)
    if m and match_close(e, e.index("(")) in (len(e) - 1, len(e) - 1 - len(m.group(3) or "")):
        return m.group(1), split_args(m.group(2))
    return None, None


def _literal(e):
    e = e.strip()
    return float(e) if NUM_RE.match(e) else None


def positive(e, ctx, depth=0):
    """True when expression e is provably non-zero positive."""
    e = _strip_parens(e)
    if depth > 4 or not e:
        return False
    lit = _literal(e)
    if lit is not None:
        return lit > 0
    name, args = _call(e)
    if name:
        if name == "max":
            return any(positive(a, ctx, depth + 1) for a in args)
        if name == "clamp" and len(args) >= 2:
            return positive(args[1], ctx, depth + 1)
        if name == "exp":
            return True
        if name == "float" and len(args) == 1:
            a = args[0].strip()
            return (a in ctx.ci and ctx.ci[a] > 0) or bool(re.fullmatch(r"[1-9]\d*", a))
        if name in ("vec2", "vec3", "vec4"):
            return bool(args) and all(positive(a, ctx, depth + 1) for a in args)
        return False
    terms = _top_split(e, "+")
    if len(terms) > 1:
        return any(positive(t, ctx, depth + 1) for t in terms) and all(nonneg(t, ctx, depth + 1) for t in terms)
    factors = _top_split(e, "*")
    if len(factors) > 1:
        return all(positive(f, ctx, depth + 1) for f in factors)
    base = re.sub(r"(\.\w+)+$", "", e)
    if re.fullmatch(r"\w+", base):
        if base in ctx.cf:
            return ctx.cf[base] > 0
        if base in ctx.ci:
            return ctx.ci[base] > 0
        asg = ctx.assignments(base)
        return bool(asg) and all(op == "=" and positive(rhs, ctx, depth + 1) for _, op, rhs in asg)
    return False


def nonneg(e, ctx, depth=0):
    """True when expression e is provably >= 0."""
    e = _strip_parens(e)
    if depth > 4 or not e:
        return False
    lit = _literal(e)
    if lit is not None:
        return lit >= 0
    if positive(e, ctx, depth + 1):
        return True
    name, args = _call(e)
    if name:
        if name in ("abs", "length", "exp", "sqrt", "smoothstep", "step", "fract", "distance"):
            return True
        if name == "dot" and len(args) == 2:
            return args[0].strip() == args[1].strip() or True and args[0].strip() == args[1].strip()
        if name == "max":
            return any(nonneg(a, ctx, depth + 1) for a in args)
        if name == "clamp" and len(args) >= 2:
            return nonneg(args[1], ctx, depth + 1)
        if name == "float" and len(args) == 1:
            return bool(re.fullmatch(r"\d+", args[0].strip())) or args[0].strip() in ctx.ci
        return False
    terms = _top_split(e, "+")
    if len(terms) > 1:
        return all(nonneg(t, ctx, depth + 1) for t in terms)
    factors = _top_split(e, "*")
    if len(factors) == 2 and factors[0].strip() == factors[1].strip():
        return True
    if len(factors) > 1:
        return all(nonneg(f, ctx, depth + 1) for f in factors)
    base = re.sub(r"(\.\w+)+$", "", e)
    if re.fullmatch(r"\w+", base):
        if base in ctx.cf:
            return ctx.cf[base] >= 0
        asg = ctx.assignments(base)
        return bool(asg) and all(op == "=" and nonneg(rhs, ctx, depth + 1) for _, op, rhs in asg)
    return False


def _has_eps(e):
    return any(0 < float(x) <= 0.01 for x in re.findall(r"(?<![\w.])(\d*\.?\d+(?:[eE][+-]?\d+)?)", e)
               if NUM_RE.match(x))


def _ignored(raw_lines, line, rule):
    for ln in (line, line - 1):
        if 1 <= ln <= len(raw_lines):
            m = IGNORE_RE.search(raw_lines[ln - 1])
            if m and "kf-lint-ignore" in raw_lines[ln - 1]:
                names = {x.strip() for x in re.split(r"[ ,]+", m.group(1)) if x.strip()}
                if rule in names or "all" in names:
                    return True
    return False


def lint_shader(relpath, raw, linemap, diags, level_override=None):
    """Lint one expanded shader source. `linemap[i]` = (origin_file, origin_line) for output line i+1."""
    code = mask_comments(raw)
    raw_lines = raw.split("\n")
    ctx = Ctx(code)
    seen = set()

    def report(rule, pos, msg, level="ERROR"):
        line = line_of(code, pos) if isinstance(pos, int) and pos >= 0 else 1
        if _ignored(raw_lines, line, rule) or (rule, line) in seen:
            return
        seen.add((rule, line))
        origin_file, origin_line = (linemap[line - 1] if linemap and 0 < line <= len(linemap) else (relpath, line))
        diags.add(level_override or level, rule, origin_file, origin_line, msg)

    # --- precision ---
    stripped = HEADER_STD.sub(" ", code)
    has_high = re.search(r"\bprecision\s+highp\s+float\s*;", code)
    if not has_high:
        report("precision-highp", 0,
               "no 'precision highp float;' (use the standard 5-line header: #ifdef GL_FRAGMENT_PRECISION_HIGH / "
               "precision highp float; / #else / precision mediump float; / #endif)")
    for m in re.finditer(r"\b(mediump|lowp)\b", stripped):
        report("precision-highp", m.start(), f"'{m.group(1)}' is not allowed; use highp (mediump only in the standard "
                                            "#else fallback header)")

    # --- hash by sin ---
    for m in re.finditer(r"\bfract\s*\(\s*sin\s*\(|\bsin\s*\([^;]*\)\s*\*\s*\d{4,}(?:\.\d*)?|43758\.5453", code):
        report("hash-sin", m.start(), "sin()-based hash noise is not portable (precision/banding differs per GPU); "
                                      "use //@include shared/hash.glsl and kfHash12()/kfHash11()")

    # --- resolution independence ---
    for m in RES_LIT.finditer(code):
        report("res-literal", m.start(), f"hard-coded resolution number {m.group(1)}; derive sizes from uTexelSize / "
                                         "uSrcTexelSize")
    for m in TEXEL_LIT.finditer(code):
        report("res-texel-literal", m.start(), f"hard-coded texel size '{m.group(0)}'; use uTexelSize")
    for m in re.finditer(r"texture2D\s*\(\s*\w+\s*,\s*[\w.]+\s*[+-]\s*vec2\(\s*-?\d*\.\d+", code):
        report("uv-offset-literal", m.start(), "fixed UV offset in a texture fetch is resolution dependent; "
                                               "multiply by uTexelSize", "WARN")

    # --- loops ---
    for m in re.finditer(r"\b(while|do)\b\s*[({]", code):
        report("loop-while", m.start(), f"'{m.group(1)}' loops are refused by Keyflaw; use for (int i = 0; i < N; i++)")
    top, loops = find_loops(code)
    for lp in loops:
        if lp.bound is None or not lp.literal:
            report("loop-bound", lp.pos, f"loop bound must be a numeric literal such as `i < 16` (got: for(...;{lp.cond};...)). "
                   "Keyflaw on the phone refuses const int / #define names: 'for loop condition must compare i with a constant'")
            if lp.bound is None:
                continue
        elif lp.bound > 256:
            report("loop-cap", lp.pos, f"loop runs {lp.bound} iterations; Keyflaw refuses more than 256")
        elif lp.bound > 64:
            report("loop-cap", lp.pos, f"loop runs {lp.bound} iterations; keep loops at 64 or fewer for mid-range "
                                       "phones (use scale/requiredParam or fewer taps)", "WARN")
    for lp in top:
        n = lp.iterations()
        if n is not None and len(lp.children) and n > 256:
            report("loop-total", lp.pos, f"nested loops total {n} iterations (limit 256 including inner loops)")

    # --- division ---
    pos_stmt = 0
    for m in re.finditer(r"/=?", code):
        i = m.start()
        line_start = code.rfind("\n", 0, i) + 1
        if code[line_start:i].lstrip().startswith("#"):
            continue
        j = m.end()
        op = _right_operand(code, j)
        if op is None:
            continue
        kind, name, text = op
        if kind == "lit":
            if _literal(text) == 0:
                report("div-guard", i, "division by zero literal")
            continue
        ok = positive(text, ctx)
        if not ok and kind in ("var", "call") and re.fullmatch(r"\w+", re.sub(r"(\.\w+)+$", "", text)):
            base = re.sub(r"(\.\w+)+$", "", text)
            before = code[max(0, i - 400):i]
            if re.search(r"\b" + re.escape(base) + r"(?:\.\w+)?\s*(?:>|>=)\s*\d*\.?\d+", before) or \
               re.search(r"\d*\.?\d+\s*(?:<|<=)\s*" + re.escape(base) + r"\b", before):
                ok = True   # explicit conditional guard (e.g. d > 0.0001 ? v / d : vec2(0.0))
        if not ok:
            report("div-guard", i, f"unguarded divisor '{text.strip()[:40]}'; write x / max({text.strip()[:20]}, 0.0001) "
                                   "or divide by a non-zero constant")

    # --- calls: pow / sqrt / log / normalize / texture2D ---
    for m in re.finditer(r"\b(pow|sqrt|inversesqrt|log|log2|normalize|texture2D)\s*\(", code):
        fn = m.group(1)
        open_i = m.end() - 1
        close_i = match_close(code, open_i)
        if close_i < 0:
            continue
        args = split_args(code[open_i + 1:close_i])
        if fn == "pow" and args and not nonneg(args[0], ctx):
            report("pow-guard", m.start(), f"pow() base '{args[0][:30]}' may be negative (NaN); use pow(max(x, 0.0), p)")
        elif fn == "sqrt" and args and not nonneg(args[0], ctx):
            report("sqrt-guard", m.start(), f"sqrt() argument '{args[0][:30]}' may be negative (NaN); use sqrt(max(x, 0.0))")
        elif fn in ("inversesqrt", "log", "log2") and args and not positive(args[0], ctx):
            report("log-guard", m.start(), f"{fn}() argument '{args[0][:30]}' may be <= 0; use {fn}(max(x, 0.0001))")
        elif fn == "normalize" and args:
            a = args[0]
            base = re.sub(r"(\.\w+)+$", "", a.strip())
            asg_ok = re.fullmatch(r"\w+", base) and ctx.assignments(base) and \
                all(op == "=" and (_has_eps(rhs) or "max(" in rhs) for _, op, rhs in ctx.assignments(base))
            if not (_has_eps(a) or "max(" in a or asg_ok):
                report("normalize-guard", m.start(), f"normalize({a[:30]}) of a possibly zero vector gives NaN; add an "
                                                     "epsilon (normalize(v + 1e-5)) or test the length first")
        elif fn == "texture2D" and len(args) >= 2:
            if not _coord_ok(args[1], m.start(), ctx):
                report("sample-guard", m.start(), f"texture fetch coordinate '{args[1][:40]}' is not clamped to 0..1; "
                                                  "use clamp(uv, 0.0, 1.0) or a mirror wrap (shared/wrap.glsl kfMirror)")
    return code


def _right_operand(code, j):
    m = re.compile(r"\s*[+-]?\s*").match(code, j)
    j = m.end()
    if j >= len(code):
        return None
    c = code[j]
    if c == "(":
        k = match_close(code, j)
        return ("group", "", code[j:k + 1]) if k > 0 else None
    n = re.compile(r"(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?").match(code, j)
    if n:
        return ("lit", "", n.group(0))
    n = re.compile(r"\w+").match(code, j)
    if not n:
        return None
    name, end = n.group(0), n.end()
    k = end
    while k < len(code) and code[k] == " ":
        k += 1
    if k < len(code) and code[k] == "(":
        close = match_close(code, k)
        if close < 0:
            return None
        end = close + 1
        kind = "call"
    else:
        kind = "var"
    sw = re.compile(r"(\.\w+)+").match(code, end)
    if sw:
        end = sw.end()
    return (kind, name, code[j:end])


def _coord_ok(expr, call_pos, ctx):
    e = expr.strip()
    if e in ("vTex", "vLayerUv"):
        return True
    if GUARD_CALL_RE.search(e):
        return True
    base = re.sub(r"(\.\w+)+$", "", e)
    if re.fullmatch(r"\w+", base):
        events = [ev for ev in ctx.assignments(base) if ev[0] < call_pos]
        if not events:
            return False
        _, op, rhs = events[-1]
        return op == "=" and (rhs in ("vTex", "vLayerUv") or bool(GUARD_CALL_RE.search(rhs)))
    return False
