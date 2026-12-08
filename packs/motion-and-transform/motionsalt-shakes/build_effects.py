#!/usr/bin/env python3
"""Generates source/manifest.json, effect.json and baked pass shaders for MOTIONSALT Shakes (v2: one effect per original preset).

The numbers in PRESETS come from tools/ffx_decode.py output (docs/shake-presets/decoded/*.json).
Time units: preset keyframe spans were read as 1000 (or 1024) raw units per frame at 30 fps; see docs/shake-presets/MAPPING.md.
Run:  python3 packs/motion-and-transform/motionsalt-shakes/build_effects.py
"""
import json
from pathlib import Path

SRC = Path(__file__).resolve().parent / "source"
DEG = None


def S(i, label, d, lo, hi, group, scale=None, show=None):
    p = {"id": i, "label": label, "type": "scalar", "default": d, "min": lo, "max": hi, "group": group}
    if scale:
        p["displayScale"] = scale
    if show:
        p["shownForChoice"] = "envMode"
        p["shownForValues"] = show
    return p


def B(i, label, d, group):
    return {"id": i, "label": label, "type": "bool", "default": d, "group": group}


def C(i, label, opts, d, group):
    return {"id": i, "label": label, "type": "choice", "options": opts, "default": d, "group": group}


EDGES = ["Transparent", "Tile", "Mirror", "Clamp"]


def timing(extra=(), gap=True, hold=True):
    ps = [C("envMode", "Timing Mode", ["Constant", "One Hit", "Looping"], 0, "Timing"),
          S("startTime", "Start Time (s)", 0, 0, 60, "Timing", show=[1, 2]),
          S("rise", "Rise (s)", 0, 0, 10, "Timing", show=[1, 2])]
    if hold:
        ps.append(S("hold", "Hold (s)", 0, 0, 10, "Timing", show=[1, 2]))
    ps.append(S("release", "Release (s)", 0.5, 0, 10, "Timing", show=[1, 2]))
    if gap:
        ps.append(S("gap", "Loop Gap (s)", 0, 0, 10, "Timing", show=[2]))
    return ps + list(extra)


def shake_params(dissolve=False):
    ps = [S("amount", "Amplitude", 0, 0, 5, "Shake"),
          S("frequency", "Frequency", 2, 0.1, 30, "Shake"),
          C("style", "Style", ["Normal", "Twitchy", "Jumpy"], 0, "Shake"),
          S("stillness", "Stillness", 0.7, 0, 1, "Shake", scale=100),
          S("twitchFreq", "Twitch Frequency", 2, 0.1, 30, "Shake"),
          S("drift", "Drift", 0.3, 0, 1, "Shake", scale=100),
          S("seed", "Seed", 0, 0, 5, "Shake")]
    if not dissolve:
        ps.insert(6, S("centerBias", "Center Bias", 0, 0, 1, "Shake", scale=100))
        ps.append(S("phase", "Phase (s)", 0, -5, 5, "Shake"))
    ps += [S("xRand", "X Rand Amp (px)", 40, 0, 960, "Position"),
           S("xWave", "X Wave Amp (px)", 0, 0, 960, "Position"),
           S("yRand", "Y Rand Amp (px)", 40, 0, 960, "Position"),
           S("yWave", "Y Wave Amp (px)", 0, 0, 960, "Position"),
           S("randFreq", "Rand Freq", 1, 0, 5, "Position"),
           S("waveFreq", "Wave Freq", 0.5, 0, 5, "Position"),
           S("zRand", "Z Rand Amp (px)", 0, 0, 960, "Depth and Tilt"),
           S("zWave", "Z Wave Amp (px)", 0, 0, 960, "Depth and Tilt"),
           S("zDist", "Z Dist", 1, 0.1, 2, "Depth and Tilt"),
           S("tRand", "Tilt Rand Amp (deg)", 0, 0, 90, "Depth and Tilt"),
           S("tWave", "Tilt Wave Amp (deg)", 0, 0, 90, "Depth and Tilt"),
           S("rAmp", "Red Amplitude", 1, 0, 5, "Channels"),
           S("gAmp", "Green Amplitude", 1, 0, 5, "Channels"),
           S("bAmp", "Blue Amplitude", 1, 0, 5, "Channels"),
           S("rPhase", "Red Phase (s)", 0, -0.5, 0.5, "Channels"),
           S("gPhase", "Green Phase (s)", 0, -0.5, 0.5, "Channels"),
           S("bPhase", "Blue Phase (s)", 0, -0.5, 0.5, "Channels"),
           S("rgbRand", "RGB Randomness", 0, 0, 5, "Channels")]
    if not dissolve:
        ps.append(S("rgbFreq", "RGB Frequency", 2, 0.1, 30, "Channels"))
    ps += [B("motionBlur", "Motion Blur", 0, "Motion Blur"),
           S("blurLen", "Mo Blur Length", 1, 0, 5, "Motion Blur"),
           C("edgeX", "Wrap X", EDGES, 2, "Edges"),
           C("edgeY", "Wrap Y", EDGES, 2, "Edges")]
    if dissolve:
        ps += [C("transDir", "Transition Dir", ["Dissolve Off to Bg", "Dissolve On from Bg"], 0, "Dissolve"),
               B("autoTrans", "Auto Trans (ignore Dissolve %)", 0, "Dissolve"),
               S("dissolve", "Dissolve Percent", 0, 0, 100, "Dissolve"),
               S("dissolveEnd", "Dissolve Percent End", 0, 0, 100, "Dissolve"),
               S("dissolveTime", "Dissolve Change Time (s)", 0, 0, 10, "Dissolve"),
               S("dissolveSpeed", "Dissolve Speed", 1, 1, 100, "Dissolve")]
        ps += timing(gap=False, hold=False)
    else:
        ps += timing()
    return ps


TWITCH = [S("amount", "Amount (%)", 0, 0, 500, "Twitch"),
          S("speed", "Speed (%)", 100, 0, 500, "Twitch"),
          S("seed", "Seed", 0, 0, 999, "Twitch"),
          S("randMin", "Randomize Minimum (%)", 0, 0, 100, "Twitch"),
          C("border", "Border", ["Mirror", "Tile", "Ignore", "Expand"], 0, "Twitch"),
          B("slideOn", "Slide", 1, "Slide"),
          S("slideAmount", "Slide Amount (%)", 50, 0, 100, "Slide"),
          S("slideTwitches", "Slide Twitches (per s)", 1, 0, 50, "Slide"),
          S("slideAngle", "Slide Direction (deg)", 0, -180, 180, "Slide"),
          S("slideSpread", "Slide Spread", 1, 0, 1, "Slide", scale=100),
          S("slideTendency", "Slide Tendency", 0, -1, 1, "Slide", scale=100),
          S("rgbSplit", "Slide RGB Split (%)", 0, 0, 100, "Slide"),
          S("slideBlur", "Slide Motion Blur (%)", 100, 0, 100, "Slide"),
          S("slideSeed", "Unique Slide Seed", 0, 0, 999, "Slide"),
          S("snap", "Slide Snap", 0.5, 0, 1, "Slide", scale=100),
          B("lightOn", "Light", 0, "Light"),
          S("lightAmount", "Light Amount (%)", 25, 0, 200, "Light"),
          S("lightTwitches", "Light Twitches (per s)", 1, 0, 50, "Light"),
          C("lightMode", "Light Behaviour", ["Brighter", "Darker", "Both"], 0, "Light"),
          S("lightSeed", "Unique Light Seed", 0, 0, 999, "Light")] + timing()

TURB = [C("type", "Displacement", ["Turbulent", "Bulge", "Twist", "Turbulent Smoother", "Bulge Smoother",
                                   "Twist Smoother", "Vertical Displacement", "Horizontal Displacement",
                                   "Cross Displacement"], 0, "Displacement"),
        S("amount", "Amount (px)", 0, 0, 400, "Displacement"),
        S("size", "Size (px)", 100, 5, 400, "Displacement"),
        S("sizeEnd", "Size at End of Morph (px)", 100, 5, 400, "Displacement"),
        S("offsetX", "Offset X (cells)", 0, -100, 100, "Displacement"),
        S("offsetY", "Offset Y (cells)", 0, -100, 100, "Displacement"),
        S("complexity", "Complexity", 1, 1, 5, "Displacement"),
        S("evolution", "Evolution (revolutions)", 0, -30, 30, "Evolution"),
        S("evolutionSpeed", "Evolution Speed (rev/s)", 0, -10, 10, "Evolution"),
        B("cycle", "Cycle Evolution", 0, "Evolution"),
        S("cycleRevs", "Cycle (in Revolutions)", 1, 1, 30, "Evolution"),
        S("seed", "Random Seed", 0, 0, 1000, "Evolution"),
        C("pinning", "Pinning", ["None", "Pin All", "Pin Horizontal", "Pin Vertical", "Pin Left", "Pin Right",
                                "Pin Top", "Pin Bottom"], 0, "Edges"),
        C("edge", "Outside Source", EDGES, 0, "Edges")] + \
       timing(extra=[S("morphTime", "Size Morph Time (s)", 0.5, 0, 10, "Timing"),
                     S("shape", "Ease (0 linear, 1 smooth)", 0, 0, 1, "Timing", scale=100)])

WARP = [S("amount", "Strength", 0, 0, 1, "Ripple", scale=100),
        S("centerX", "Center X", 0.5, 0, 1, "Ripple", scale=100),
        S("centerY", "Center Y", 0.5, 0, 1, "Ripple", scale=100),
        S("radius", "Radius (px)", 550, 0, 2000, "Ripple"),
        S("insideRadius", "Inside Radius (px)", 500, 0, 2000, "Ripple"),
        S("waveWidth", "Wave Width (px)", 115, 2, 2000, "Ripple"),
        S("waveWidthEnd", "Wave Width at End of Morph", 115, 2, 2000, "Ripple"),
        S("height", "Height", 45, 0, 100, "Ripple"),
        S("perpHeight", "Perpendicular Height", 0, 0, 100, "Ripple"),
        S("speed", "Speed (waves/s)", 0.6, -15, 15, "Ripple"),
        S("phase", "Phase (turns)", 0, -1, 1, "Ripple"),
        S("falloff", "Falloff", 100, -100, 100, "Ripple"),
        C("waveform", "WaveForm", ["Sine", "Triangle", "Square", "Sawtooth", "Circle", "Semicircle", "Uncircle",
                                   "Half Sine"], 0, "Ripple"),
        C("twirl", "Twirl", ["Off", "On", "Super Twirl", "Hyper Twirl"], 0, "Ripple"),
        C("intensity", "Intensity", ["Low", "Normal", "Super"], 1, "Ripple"),
        S("lightLevel", "Light Level", 15, 0, 400, "Light"),
        S("lightWidth", "Light Width", 40, 0, 100, "Light"),
        S("lightFocus", "Light Focus", 30, -100, 100, "Light"),
        S("lightAngle", "Light Angle (deg)", 90, -180, 180, "Light"),
        S("lightElevation", "Light Elevation", 75, 0, 100, "Light"),
        S("ambient", "Ambient Light", 100, 0, 100, "Light"),
        C("applyMode", "Apply Mode", ["Normal", "Add", "Screen", "Multiply"], 1, "Light"),
        C("pin", "Pin", ["No Pin", "Pin Edges", "Pin Center"], 0, "Pinning"),
        S("pinWidth", "Pin Width", 50, 1, 100, "Pinning"),
        C("edge", "Outside Source", EDGES, 0, "Edges")] + \
       timing(extra=[S("morphTime", "Wave Width Morph Time (s)", 0.5, 0, 10, "Timing"),
                     S("shape", "Ease (0 linear, 1 smooth)", 0, 0, 1, "Timing", scale=100)])


def defaults(params):
    return {p["id"]: p["default"] for p in params}


def preset(params, pid, label, **over):
    v = defaults(params)
    for k in over:
        assert k in v, (pid, k)
    v.update(over)
    for p in params:
        if p["type"] == "scalar":
            assert p["min"] <= v[p["id"]] <= p["max"], (pid, p["id"], v[p["id"]])
    return {"id": pid, "label": label, "values": v}


SH = shake_params()
SHD = shake_params(dissolve=True)
SH_COMMON = dict(xRand=0, yRand=0)
P_SHAKE = [
    preset(SH, "shake_1", "Shake 1", amount=5, frequency=20, seed=0.268, xRand=80, yRand=150, zRand=5, tRand=2.5,
           envMode=1, release=0.48),
    preset(SH, "small_shake", "Small Shake", amount=2, frequency=2, seed=0, xRand=11, xWave=13, yRand=5, yWave=2,
           envMode=0),
]
P_DISS = [
    preset(SHD, "shake_2", "Shake 2", amount=5, frequency=20, seed=0, xRand=192, yRand=96, blurLen=0.5,
           dissolve=20, dissolveEnd=20, dissolveTime=0, dissolveSpeed=100, envMode=1, release=0.38),
    preset(SHD, "shake_3", "Shake 3", amount=3.5, frequency=10, seed=0.39, xRand=192, yRand=96, blurLen=0.5,
           dissolve=24, dissolveEnd=0, dissolveTime=0.23, dissolveSpeed=6.5, envMode=0),
]
TW_BASE = dict(speed=150, slideAmount=50, slideTwitches=1, slideBlur=100, envMode=1, rise=0, hold=0)
P_TWITCH = [
    preset(TWITCH, "shake_1_twitch", "Shake 1 Twitch", amount=100, slideSeed=59, lightOn=1, lightAmount=25,
           release=0.17, **TW_BASE),
    preset(TWITCH, "shake_2_twitch", "Shake 2 Twitch", amount=100, slideSeed=40, lightOn=1, lightAmount=25,
           release=0.17, **TW_BASE),
    preset(TWITCH, "shake_3_twitch", "Shake 3 Twitch", amount=70, speed=45, slideAmount=50, slideTwitches=1,
           slideBlur=100, slideSeed=0, lightOn=0, lightAmount=50, envMode=1, release=0.32),
    preset(TWITCH, "rgb_shake", "RGB Shake", amount=100, speed=150, slideAmount=20, slideTwitches=1, rgbSplit=78,
           slideBlur=100, slideSeed=254, lightOn=0, envMode=1, release=0.33),
    preset(TWITCH, "small_constant", "Small Constant Shake", amount=4, speed=125, slideAmount=25, slideTwitches=9,
           rgbSplit=50, slideBlur=35, slideSeed=0, lightOn=1, lightAmount=150, envMode=0),
    preset(TWITCH, "build_up", "Build Up Shake", amount=100, speed=150, slideAmount=50, slideTwitches=1, rgbSplit=15,
           slideBlur=100, slideSeed=40, lightOn=0, lightAmount=20, envMode=1, rise=0.27, release=0.18),
]
P_TURB = [
    preset(TURB, "turbulent_2", "Turbulent 2", amount=50, size=200, sizeEnd=200, envMode=0),
    preset(TURB, "xenoz_style", "Xenoz Style Turb", amount=30, size=80, sizeEnd=220, envMode=1, release=1.77,
           morphTime=1.77),
    preset(TURB, "trurb_shake", "Trurb Shake", amount=85, size=87, sizeEnd=299, pinning=1, envMode=1, release=0.37,
           morphTime=0.37),
]
P_WARP = [
    preset(WARP, "warp_shake", "Warp Shake", amount=1, waveWidth=115, waveWidthEnd=1000, morphTime=0.37, envMode=0),
]



# ---------------------------------------------------------------------------
# v2 design (owner request, 2026-12-08): every original After Effects shake file is ONE effect with the
# original name and its look BAKED IN. Only Amount, Speed (and Start Time / Build Up Time where the
# preset is a one-hit) are exposed. No preset dropdowns, no tuning panels. The templates above
# (SH, SHD, TWITCH, TURB, WARP and the P_* values) are the source of the baked numbers.
# ---------------------------------------------------------------------------
import re



def uname(pid):
    return "u" + pid[0].upper() + pid[1:]

SHAKE_FREQ = ["frequency", "twitchFreq", "randFreq", "waveFreq", "rgbFreq"]

def fnum(v):
    return format(float(v), ".6f")

def bake(src, params, values, speed_ids, amount_scale_id, exposed_direct, env=None):
    """Rename every template uniform to kb_<name>; baked ones become const floats, Amount/Speed scale the
    preset value by the exposed percent uniform, exposed_direct stay real uniforms."""
    used_exposed = set()
    decl = []
    ids = [p["id"] for p in params]
    for pid in ids:
        u = uname(pid)
        src = re.sub(r"uniform\s+float\s+" + u + r"\s*;[ \t]*", "", src)
    for pid in ids:
        u = uname(pid)
        v = values[pid]
        if env and pid in env:
            if re.search(r"\b" + u + r"\b", src):
                src = re.sub(r"\b" + u + r"\b", env[pid], src)
                used_exposed.add("duration")
            continue
        if pid in exposed_direct:
            if re.search(r"\b" + u + r"\b", src):
                used_exposed.add(pid)
                decl.append("uniform float %s;" % u)
            continue
        if not re.search(r"\b" + u + r"\b", src):
            continue
        if pid == amount_scale_id:
            expr = "(%s * uAmount * 0.01)" % fnum(v)
            used_exposed.add("amount")
        elif pid in speed_ids:
            expr = "(%s * uSpeed * 0.01)" % fnum(v)
            used_exposed.add("speed")
        else:
            expr = None
        if expr is None:
            src = re.sub(r"\b" + u + r"\b", "kb_" + u, src)
            decl.append("const float kb_%s = %s;" % (u, fnum(v)))
        else:
            src = re.sub(r"\b" + u + r"\b", expr, src)
    ds = []
    if "amount" in used_exposed:
        ds.append("uniform float uAmount;")
    if "speed" in used_exposed:
        ds.append("uniform float uSpeed;")
    if "duration" in used_exposed:
        ds.append("uniform float uDuration;")
    ds += decl
    block = "\n// baked preset values (original After Effects preset)\n" + "\n".join(ds) + "\n"
    m = re.search(r"uniform vec2 uTexelSize;[ \t]*\n", src)
    assert m, "no uTexelSize line"
    src = src[:m.end()] + block + src[m.end():]
    return src, used_exposed

def exposed_params(duration_default, buildup_default=None):
    ps = [S("amount", "Amount (%)", 100, 0, 300, "Shake"),
          S("speed", "Speed (%)", 100, 0, 400, "Shake"),
          S("duration", "Duration (s, 0 = never settles)", duration_default, 0, 30, "Timing"),
          S("startTime", "Start Time (s)", 0, 0, 60, "Timing"),
          S("motionBlur", "Motion Blur (%)", 100, 0, 300, "Motion Blur")]
    if buildup_default is not None:
        ps.append(S("rise", "Build Up Time (s)", buildup_default, 0, 10, "Timing"))
    return ps

MB_GLSL = """
// ---- motion blur: temporal supersampling over the shutter interval (shared by every effect) ----
uniform float uMotionBlur;
float kbIgn(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); // kf-lint-ignore: res-literal interleaved gradient noise constants
}
void main() {
    float mb = clamp(uMotionBlur, 0.0, 300.0) * 0.01;
    if (mb < 0.001) {
        gl_FragColor = kbShade(uTime);
        return;
    }
    // 100 % = 1/48 s shutter (180 degrees at 24 fps). 6..16 taps, stratified with per-pixel jitter.
    float taps = floor(mix(6.0, 16.0, clamp(mb, 0.0, 1.0)) + 0.5);
    float shutter = mb * 0.0208333;
    float j = kbIgn(vTex / max(uTexelSize, vec2(0.00001)));
    vec4 acc = vec4(0.0);
    for (int i = 0; i < 16; i++) {
        if (float(i) >= taps) break;
        float f = (float(i) + j) / max(taps, 1.0) - 0.5;
        acc += kbShade(uTime + shutter * f);
    }
    gl_FragColor = acc / max(taps, 1.0);
}
"""

def to_shade(src):
    """Turn main() into vec4 kbShade(float uT) so the wrapper can sample it at several times."""
    i = src.index("void main() {")
    head, body = src[:i], src[i:]
    body = body.replace("void main() {", "vec4 kbShade(float uT) {", 1)
    body = re.sub(r"\buTime\b", "uT", body)
    body = re.sub(r"gl_FragColor\s*=\s*(.*?);\s*return;", r"return \1;", body, flags=re.S)
    body = re.sub(r"gl_FragColor\s*=\s*(.*?);", r"return \1;", body, flags=re.S)
    return head + body + MB_GLSL

def find(pres, pid):
    return dict([p for p in pres if p["id"] == pid][0]["values"])

TEMPLATES = {"shake": ("ms_shake", SH), "dissolve": ("ms_dissolve_shake", SHD), "twitch": ("ms_twitch", TWITCH),
             "turb": ("ms_turbulent_shake", TURB), "warp": ("ms_warp_shake", WARP)}

# id, display name (original file name), Keyflaw category, [(template, values, speed ids, amount id)], keep rise exposed
EFFECTS = [
    ("shake_1", "Shake 1", "Gerak", [("shake", find(P_SHAKE, "shake_1")), ("twitch", find(P_TWITCH, "shake_1_twitch"))]),
    ("shake_2", "Shake 2", "Gerak", [("dissolve", find(P_DISS, "shake_2")), ("twitch", find(P_TWITCH, "shake_2_twitch"))]),
    ("shake_3", "Shake 3", "Gerak", [("dissolve", find(P_DISS, "shake_3")), ("twitch", find(P_TWITCH, "shake_3_twitch"))]),
    ("small_shake", "Small Shake", "Gerak", [("shake", find(P_SHAKE, "small_shake"))]),
    ("rgb_shake", "RGB Shake", "Gerak", [("twitch", find(P_TWITCH, "rgb_shake"))]),
    ("small_constent_shake", "Small Constent Shake", "Gerak", [("twitch", find(P_TWITCH, "small_constant"))]),
    ("build_up_shake", "Build Up Shake", "Gerak", [("twitch", find(P_TWITCH, "build_up"))]),
    ("warp_shake", "Warp Shake", "Distorsi", [("warp", dict(find(P_WARP, "warp_shake"), morphTime=0.37))]),
    ("turbulent_2", "Turbulent 2", "Distorsi", [("turb", dict(find(P_TURB, "turbulent_2"), evolutionSpeed=3))]),
    ("xenoz_style_turb", "Xenoz Style Turb", "Distorsi", [("turb", dict(find(P_TURB, "xenoz_style"), evolutionSpeed=3))]),
    ("trurb_shake", "Trurb Shake", "Distorsi", [("turb", dict(find(P_TURB, "trurb_shake"), evolutionSpeed=3))]),
]


def amount_id(tpl):
    return {"shake": "amount", "dissolve": "amount", "twitch": "amount", "turb": "amount", "warp": "amount"}[tpl]

def speed_ids(tpl):
    return {"shake": SHAKE_FREQ, "dissolve": SHAKE_FREQ, "twitch": ["speed"], "turb": ["evolutionSpeed"],
            "warp": ["speed"]}[tpl]

def build_all():
    import shutil
    eff_root = SRC / "effects"
    if eff_root.exists():
        shutil.rmtree(eff_root)
    ids = []
    for eid, name, cat, layers in EFFECTS:
        out = eff_root / eid
        out.mkdir(parents=True)
        passes = []
        exposed = set()
        settle_used = False
        envmodes = []
        rise_default = None
        # Duration = total length of the one-hit layers (default = longest original). Constant layers in a
        # mixed effect (Shake 3) get their own "Settle After" control so the default look is unchanged.
        def _d0(v):
            return (v["rise"] + v.get("hold", 0.0) + v["release"]) if v["envMode"] != 0 else 0.0
        dmax = max([_d0(v) for _, v in layers] + [0.0])
        has_hit = dmax > 0.0
        duration_default = round(dmax, 3)
        for n, (tpl, vals) in enumerate(layers):
            folder, params = TEMPLATES[tpl]
            src = (SRC.parent / "templates" / (folder + ".frag")).read_text()
            vals = dict(vals)
            if "slideBlur" in vals:
                vals["slideBlur"] = 0.0      # old built-in slide blur replaced by the shared motion blur
            if "motionBlur" in vals:
                vals["motionBlur"] = 0.0
            direct = {"startTime"}
            buildup = (tpl == "twitch" and eid == "build_up_shake")
            if buildup:
                direct.add("rise")
            d0 = _d0(vals)
            ctl = "uSettle" if (d0 <= 0.0001 and has_hit) else "uDuration"
            env = {"envMode": "(%s > 0.0001 ? 1.0 : 0.0)" % ctl}
            if d0 > 0.0001:
                k = "uDuration / %s" % fnum(dmax)
                if buildup:
                    env["release"] = "max(uDuration - uRise, 0.02)"
                    env["hold"] = "0.0"
                else:
                    env["rise"] = "(%s * %s)" % (fnum(vals["rise"]), k)
                    env["hold"] = "(%s * %s)" % (fnum(vals.get("hold", 0.0)), k)
                    env["release"] = "(%s * %s)" % (fnum(vals["release"]), k)
                if "morphTime" in vals:
                    env["morphTime"] = "(uDuration > 0.0001 ? %s * %s : %s)" % (fnum(vals["morphTime"]), k, fnum(vals["morphTime"]))
            else:
                env["rise"] = "0.0"
                env["hold"] = "0.0"
                env["release"] = ctl
                if ctl == "uSettle":
                    settle_used = True
            baked, used = bake(src, params, vals, speed_ids(tpl), amount_id(tpl), direct, env)
            if ctl == "uSettle" and "uSettle" in baked is False:
                pass
            if "uSettle" in baked:
                baked = baked.replace("uniform float uAmount;", "uniform float uSettle;\nuniform float uAmount;", 1) if "uniform float uAmount;" in baked else baked.replace("uniform float uSpeed;", "uniform float uSettle;\nuniform float uSpeed;", 1)
            if baked.count("uDuration") == 1:
                baked = baked.replace("uniform float uDuration;\n", "")
            baked = to_shade(baked)
            fname = "pass%d.frag" % n
            (out / fname).write_text(baked)
            passes.append({"shader": fname})
            exposed |= used
            envmodes.append(vals["envMode"])
            if buildup:
                rise_default = vals["rise"]
        oneshot = any(m != 0 for m in envmodes)
        ps = exposed_params(duration_default, buildup_default=rise_default)
        if settle_used:
            ps.insert(3, S("settle", "Settle After (s, 0 = never settles)", 0, 0, 30, "Timing"))
        d = {"id": eid, "name": name, "category": cat, "params": ps, "passes": passes}
        (out / "effect.json").write_text(json.dumps(d, indent=2) + "\n")
        ids.append(eid)
    manifest = {"format": 1, "api": 1, "id": "motionsalt.shakes", "name": "MOTIONSALT Shakes", "version": "2.1.0",
                "versionCode": 3, "author": "MOTIONSALT",
                "description": "The 11 original shake presets as ready-made effects with their original names. Apply one, keyframe Amount and Speed.",
                "license": "CC0-1.0", "effects": ids}
    (SRC / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    return ids


if __name__ == "__main__":
    for e in build_all():
        d = json.loads((SRC / "effects" / e / "effect.json").read_text())
        print(e, [p["id"] for p in d["params"]], len(d["passes"]), "pass(es)")
