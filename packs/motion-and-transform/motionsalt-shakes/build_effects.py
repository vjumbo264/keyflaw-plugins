#!/usr/bin/env python3
"""Generates source/manifest.json and source/effects/*/effect.json for MOTIONSALT Shakes.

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


def make(eid, name, cat, params, presets, new_over, thumb_over):
    d = {"id": eid, "name": name, "category": cat, "params": params, "presets": presets,
         "newInstanceValues": new_over, "thumbnailValues": thumb_over,
         "passes": [{"shader": "pass0.frag"}]}
    out = SRC / "effects" / eid
    out.mkdir(parents=True, exist_ok=True)
    (out / "effect.json").write_text(json.dumps(d, indent=2) + "\n")


def vals(pres, pid, **over):
    v = dict([p for p in pres if p["id"] == pid][0]["values"])
    v.update(over)
    return v


make("ms_shake", "MS Shake", "Gerak", SH, P_SHAKE, vals(P_SHAKE, "small_shake"),
     vals(P_SHAKE, "shake_1", envMode=0, amount=3))
make("ms_twitch", "MS Twitch Shake", "Gerak", TWITCH, P_TWITCH, vals(P_TWITCH, "small_constant", amount=40),
     vals(P_TWITCH, "rgb_shake", envMode=0))
make("ms_dissolve_shake", "MS Dissolve Shake", "Gerak", SHD, P_DISS, vals(P_DISS, "shake_3"),
     vals(P_DISS, "shake_3", dissolve=35, dissolveEnd=35))
make("ms_turbulent_shake", "MS Turbulent Shake", "Distorsi", TURB, P_TURB, vals(P_TURB, "turbulent_2", evolutionSpeed=2),
     vals(P_TURB, "turbulent_2", amount=70, evolutionSpeed=2))
make("ms_warp_shake", "MS Warp Shake", "Distorsi", WARP, P_WARP, vals(P_WARP, "warp_shake", morphTime=0.01),
     vals(P_WARP, "warp_shake", morphTime=0.01))

manifest = {"format": 1, "api": 1, "id": "motionsalt.shakes", "name": "MOTIONSALT Shakes", "version": "1.0.0",
            "versionCode": 1, "author": "MOTIONSALT",
            "description": "Shake presets rebuilt as Keyflaw effects: Sapphire-style shake, dissolve shake, Twitch-style slide/RGB shakes, turbulent displace and ripple warp.",
            "license": "CC0-1.0",
            "effects": ["ms_shake", "ms_twitch", "ms_dissolve_shake", "ms_turbulent_shake", "ms_warp_shake"]}
(SRC / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
for e in manifest["effects"]:
    n = len(json.loads((SRC / "effects" / e / "effect.json").read_text())["params"])
    print(e, n, "params")
