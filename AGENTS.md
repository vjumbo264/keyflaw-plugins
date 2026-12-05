# AGENTS.md - how to add or change a pack in this repo

You are an AI agent working for **Victor (MOTIONSALT)**, who works only from an Android phone. This repo is the one
place where all his **Keyflaw / Keyflow** shader effect packs (`.kfplug`, `.kfpack`) live. You build, test and
publish them without his help. Read this file fully; it is meant to be enough on its own.

## 0. Ground rules
1. **Format authority:** `skills/keyflaw-effect-builder/SKILL.md`. Section P = `.kfplug` (default for new packs), the rest = `.kfpack`. Never mix the two formats.
2. **Secrets:** never write a token, password or personal data into any file, commit message, log or URL. Tokens go through the environment / `GIT_ASKPASS` only. Never commit third-party packs, footage or fonts.
3. **No front-end work.** Do not design websites/applets here. If your host forces an app shell (e.g. Google AI Studio), keep `host-frontend/index.html` a one-line placeholder titled "keyflaw-plugins".
4. **Autonomy:** do not ask Victor questions you can answer yourself. Choose a sensible default and log it in `docs/FINDINGS.md`.
5. **State:** on start read `BUILD_STATE.json`, then all of `docs/FINDINGS.md`. Append discoveries/failures (exact error text) to FINDINGS the moment you learn them. Commit + push after every small unit.
6. **Honesty:** the simulator cannot run Keyflaw. Only Victor can mark a pack `confirmed on phone` (see section 8). Never claim phone-verified.

## 1. Layout
```
packs/<name>/
  source/              manifest.json (.kfplug) or suite.json (.kfpack) + effects/<id>/...   <- you edit this
  test.json            simulator config (tolerance, allowBlank, extra states)               <- you edit this
  README.md CHANGELOG.md                                                                   <- you edit these
  references/          approved reference sheets   (written by the simulate workflow only)
  screenshots/         latest PNG sheets, GIFs, report.json/md (written by the simulate workflow only)
  STATUS.json          {"confirmed_on_phone": null|{version,date}}  (Victor only)
shared/                reusable GLSL, pulled in with  //@include shared/<file>.glsl  (expanded at build time)
skills/                format authority (SKILL.md)
tools/                 kf.py (the one command), kflib/ (validator, lint, packer), sim/ (headless-gl simulator)
tests/                 unit tests (python3 -m unittest discover -s tests -t .)
docs/                  FINDINGS.md, SIMULATOR_LIMITS.md, BUILD_PROMPT.md
.github/workflows/     ci.yml, simulate.yml, release.yml
README.md              GENERATED index of all packs - never edit by hand (python3 tools/kf.py index)
```
Folder name `<name>` is lowercase letters/digits/hyphens. The pack `id` (in the manifest) is permanent.

## 2. Add a new pack (step by step)
1. `python3 tools/kf.py new <name> --id motionsalt.<word> --effect <effect_id> --title "Title"` (add `--format kfpack` only if asked). It creates a lint-clean working example.
2. Edit `source/effects/<id>/effect.json` and the `pass*.frag` files. More effects: add a folder `effects/<id>/` and list the id in `manifest.json` `effects`.
3. `python3 tools/kf.py validate <name>` until it prints `0 error(s)`. Every message names a rule, file:line and the fix.
4. Simulate (locally if node + xvfb exist: `(cd tools/sim && npm ci)` once, then `python3 tools/kf.py sim <name>`), otherwise push and let CI do it. Look at the PNG sheets (see section 5) and fix what looks wrong.
5. Write `README.md` and a `CHANGELOG.md` section `## <version>`.
6. Push. Run workflow **simulate** with `pack=<name>`, `approve=true` after you have looked at the screenshots. It commits `references/`, `screenshots/` and the index.
7. Run workflow **release** with `pack=<name>`. Done when the Release asset exists (the workflow regenerates `README.md`).

## 3. Change an existing pack
Edit `source/`. **Bump `version` (MAJOR.MINOR.PATCH) and, for `.kfplug`, `versionCode` (integer, strictly greater than the last release)**; otherwise Keyflaw refuses the install. Add a CHANGELOG section. Never rename/remove a param id, reorder choice options, or change a pack/effect id (keyframes and projects reference them; add new params instead). Then steps 3-7 above. A source change makes the old simulation report stale; release-check refuses stale reports, so re-run the simulate workflow. If the look changed on purpose, re-approve; if not, the `reference-mismatch` failure just caught a regression.

## 4. Writing shaders: the rules the lint enforces (rule ids in brackets)
- Start every shader with the 5-line `GL_FRAGMENT_PRECISION_HIGH` header, floats are `highp`. [precision-highp]
- GLSL ES 1.00 only: `texture2D`, `varying`, `gl_FragColor`; no `#version`, `#extension`, `while`, `do`, arrays of dynamic size.
- Loops: `for (int i = 0; i < N; i++)` with N a NUMERIC LITERAL (never a `const int` or #define name: the phone rejects it with "for loop condition must compare i with a constant"), N <= 256; keep taps small (phones are slow). [loop-bound, loop-cap, loop-total, loop-while]
- Float literals (`1.0`, never `1`). Integers only as loop counters.
- **Colour is premultiplied** in and out: `kfUnpremul(c)`, do colour maths, `kfPremul(rgb, a)` (`shared/premul.glsl`).
- No `sin()` based hashes (`fract(sin(dot(..))*43758.5)`): use `shared/hash.glsl`. [hash-sin]
- Sizes are resolution independent: use `uTexelSize` or UV fractions, never pixel constants like `* 8.0` for distances. Use `kfAspect` for round shapes. [res-literal, res-texel-literal, uv-offset-literal]
- Guard every `/`, `pow`, `sqrt`, `log`, `normalize`, `atan` and every texture coordinate: `max(d, 0.0001)`, `clamp(uv, 0.0, 1.0)` or `kfMirror(uv)`. NaN can black-screen the GPU. [div-guard, pow-guard, sqrt-guard, log-guard, normalize-guard, sample-guard]
- Default param values should leave the picture unchanged (`amount` 0); put the starting look in `newInstanceValues` and the library card look in `thumbnailValues`.
- Uniform name = `u` + param id with first letter capital (`blockSize` -> `uBlockSize`), always `float`. Every param must be used by some pass.
- Suppress one deliberate lint hit with `// kf-lint-ignore: <rule> <reason>` on that line or the line above, with a reason. Use rarely.
- Built-in inputs (.kfplug): `uTexture` (previous pass; pass 0 = effect input), `uInput`, `uOriginal`, `uPrev` (output of `prevPass`), `uTexelSize`, `uSrcTexelSize`, `uTime`, `uLayerDuration`, `uPyramidScale`, varyings `vTex`, `vLayerUv`. Multi-pass: `scale`, `prevPass`, `floatTarget`, `requiredParam` + `requiredMinimum` (see SKILL.md P4).
- Shared code: `//@include shared/x.glsl` on its own line. Shared files hold only functions/constants. Add a snippet to `shared/` when a second pack needs it, prefix names with `kf`, document it in `shared/README.md`.

## 5. The simulator (what it checks)
`python3 tools/kf.py sim [pack ...] [--approve] [--require-references] [--update-screenshots] [--out DIR]`
Runs under `xvfb-run` with headless-gl (strict GLSL ES 1.00, same dialect as the phone). For every effect it renders, through all passes and params:
- states: `default`, `min` (all params at min), `max`, `newInstance`, `thumbnail`, one per preset, plus extra states from `test.json`;
- test images generated by the tool: `opaque`, `transparent` (soft-edged subject with partial alpha), three `video0..2` frames;
- two resolutions: `landscape` 384x216 and `portrait` 216x384.

**Fails (exit 1)** on: shader compile/link error (`compile`), NaN/Inf in a full-float re-render (`nan-inf`), fully transparent or fully black output (`blank-output`; allow deliberately in `test.json` `allowBlank`: `"effect"`, `"effect:state"` or `"effect:state:image"`, `*` wildcards), render errors, and any mismatch against the approved references beyond tolerance (`reference-mismatch`). Warns on non-premultiplied output, animation that never changes, unsupported pass settings.

Output (in `--out`, default `sim-out/<pack>/`): `<effect>_landscape.png`, `<effect>_portrait.png` (contact sheets: columns = opaque | transparent | video1, rows = states in order), `<effect>_animated.gif` for effects declaring `uTime`, `report.json`, `report.md`, `*_diff.png` on mismatch. **Open the PNGs and look at them**: the automated checks cannot tell a good effect from an ugly one.

`test.json` fields: `stillTime` (seconds, default 0.5), `layerDuration` (default 2.0), `tolerance` {`mean` 0-255 average abs diff, default 2.0; `fraction` of pixels differing by >32, default 0.005}, `allowBlank` [..], `effects` { "<id>": { "states": { "name": {"paramId": value} }, "allowBlank": [..] } }.

Limits and assumptions about Keyflaw behaviour: `docs/SIMULATOR_LIMITS.md`.

## 6. Releases
One immutable GitHub Release per pack version: tag `<pack-folder>-v<version>`, asset `<pack id>-<version>.<kfplug|kfpack>`. Never overwrite or delete one; to fix a release, ship a new version. `release-check` (run by the workflow, also `python3 tools/kf.py release-check <name>`) enforces: version is MAJOR.MINOR.PATCH and greater than released ones; `.kfplug` versionCode greater; CHANGELOG has the section; the committed simulation report passed and matches the current source; approved references exist.
Victor imports the asset on his phone from the Releases page or the README index link.

## 7. Running things on GitHub Actions
- **ci** runs on every push: unit tests, validate, simulate, build, index-up-to-date check. Read failures in the run log; artifacts `sim-out` and `dist` hold renders and built packs.
- **simulate** (manual): inputs `pack`, `approve`, `update_screenshots`. **release** (manual): input `pack`.
- Trigger/read them with `gh` (`gh workflow run simulate.yml -f pack=NAME -f approve=true`, `gh run watch`, `gh run view --log`) or the REST API (`POST /repos/vjumbo264/keyflaw-plugins/actions/workflows/<file>/dispatches` with `{"ref":"main","inputs":{...}}`; `GET .../actions/runs`).
- If your sandbox cannot run node/GL, push and use Actions as your test bench. If your GitHub connector fails use git over HTTPS (token via `GIT_ASKPASS`, never in the URL), then `gh`, then the REST API.

## 8. Status labels (README index)
`needs simulation` -> `passed simulation` (automatic) -> `confirmed on phone` (**only Victor**, by editing `packs/<name>/STATUS.json` to `{"confirmed_on_phone": {"version": "1.0.0", "date": "YYYY-MM-DD"}}`; a version bump resets it). Agents never write that field.

## 9. Checklist before you say "done"
`python3 -m unittest discover -s tests -t .` passes; `kf.py validate` is clean; sim passed on Actions and you looked at the sheets; references approved; CHANGELOG + README written; release exists with the asset; `BUILD_STATE.json` and `docs/FINDINGS.md` updated and pushed. Final message to Victor: what works, what the simulator cannot verify, the release link, and what he must test on the phone.
