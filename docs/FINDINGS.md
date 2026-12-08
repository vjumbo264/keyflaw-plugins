# FINDINGS

Append-only log of discoveries, failures (exact errors) and decisions. Newest at the bottom.

## 2026-12-05 session 1
- Skill upload `keyflaw-effect-builder.zip` contains a single file, `keyflaw-effect-builder/SKILL.md` (71 KB). No separate scripts: `kfpack_build.py` and `kfplug_build.py` exist only as code blocks inside SKILL.md (sections 8 and P8).
- Repo `vjumbo264/keyflaw-plugins` did not exist (HTTP 404); created public via `POST /user/repos` (HTTP 201). Token verified with `GET /user` -> login `vjumbo264`.
- DECISION: the build prompt delivered to me contains the live PAT. `docs/BUILD_PROMPT.md` is stored with that line redacted.
- Sandbox: Python 3.12, Node 22, root, Xvfb + Mesa EGL/GLES libs present, network limited to github/npm/pypi/ubuntu mirrors.
- PROBE (sandbox, OK): `npm i gl@8 pngjs gifenc` works. headless-gl 8.1.6 under `xvfb-run` gives a WebGL 1.0 / ANGLE context with STRICT GLSL ES 1.00 compile errors (e.g. `2*1.0` -> "wrong operand types"). OES_texture_float is present, RGBA32F framebuffers are complete and `readPixels(FLOAT)` returns real `Infinity`/`NaN` -> the simulator can detect NaN/Inf directly. WEBGL_color_buffer_float is NOT exposed, but float FBOs still work. DECISION: simulator = Node + headless-gl (same strict ES 1.00 the phone uses) run under xvfb on GitHub Actions; validator/packer/lint/index = Python stdlib only.
- BUG in SKILL.md section P8 `kfplug_build.py`: its loop check demands a numeric LITERAL bound (`(\d+)\s*$`) and errors on `const int TAPS = 20; for (...; i < TAPS; ...)`, although SKILL.md's own patterns (sections 4, 7) use const-int bounds. Also its uniform regex misses `uniform highp float x;` and `uniform float a, b;`. The port in tools/kflib fixes both (const ints resolved; qualifiers and comma lists parsed).
- NOTE in SKILL.md section 7: the dither helper `fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453)` is exactly the sin-based hash the owner's portability rules forbid. shared/hash.glsl provides a sine-free replacement; the lint flags the sin form.

## 2026-12-05 session 2 (continued from session 1)
- Resumed from BUILD_STATE.json. Repo already had skill import + probes; no packs, no tools yet.
- GitHub auth in this sandbox: `git credential-cache` daemon does NOT survive between tool calls, so each push call re-supplies the token via GIT_ASKPASS from the environment (token never written to the repo or to a file). Reading the public repo needs no auth.
- Built `tools/kf.py` + `tools/kflib/*` (Python stdlib only): scaffold, validate, lint, build, index, release-check, release-notes.
- Validators ported from SKILL.md P8 (kfplug) and section 8 (kfpack) with fixes: const-int loop bounds are resolved (the skill's kfplug validator rejected `i < TAPS`), `uniform highp float x;` and `uniform float a, b;` are parsed, JSON errors carry line/col, shader findings map back through `//@include` to the origin file:line, `kfplug` checks reject kfpack-only fields (`parameters`, `key`, `expandBounds`, `usesNativeMotionBlur`, string passes) and vice versa.
- DECISION (precision header): the skill does not say whether Keyflow prepends a `precision` statement to .kfplug shaders. GLSL ES 1.00 fragment shaders need one, and a duplicate declaration is legal, so the lint REQUIRES the standard 5-line header (highp with mediump #else fallback) in every shader of both formats. The simulator prepends nothing, so a missing header is a compile error there too.
- Lint design: text-based (not a full GLSL parser). Divisors/pow/sqrt/log/normalize/texture coordinates are accepted only when a guard is visible (max/clamp/abs/exp, positive const, conditional `d > eps`, or all assignments of the variable guarded). Anything else is an ERROR with the fix in the message; `// kf-lint-ignore: <rule> <reason>` suppresses one line deliberately.
- Lint test bug found and fixed: the ternary guard `(d > eps) ? v / d : ...` has its condition BEFORE the `?`; the first regex only looked after it.

## 2026-12-05 session 3 (continued)
- Resumed from BUILD_STATE.json: items 2 and 4 done, skeleton + shared/ present. Skill zip was not re-attached; the imported SKILL.md in skills/ was used as format authority.
- This session's prompt again contained the live PAT. Kept it out of files/commits (docs/BUILD_PROMPT.md stays redacted); used it only via GIT_ASKPASS/GH_TOKEN env against api.github.com and github.com. PAT works for: repo read/write, pushing `.github/workflows/*`, `workflow_dispatch` via REST (HTTP 204), reading runs/jobs/logs, releases created by the workflow token.
- FOUND: both pack formats keep effects under `effects/<id>/` (the kfpack scaffold uses `source/effects/MS_x/shader.glsl`); first sim run failed on kfpack until loadEffects used `stage/effects/<id>`. Fixed.
- FOUND: headless-gl exposes OES_texture_float AND OES_texture_float_linear (probe), so the NaN-check render keeps bilinear filtering. gifenc exports GIFEncoder/quantize/applyPalette (CJS ok).
- FOUND: first sim PNG sheets at 480x270 were ~720 KB; 384x216 + lower video noise gives ~450 KB (smooth gradients compress badly in PNG). Accepted.
- TEST BUGS (mine, fixed): sim tests used the wrong effect id (pack is `demo-pack` so effect `demo_pack`); index tests asserted on the whole README whose static header contains the status words -> assert on the pack row only; test module imported `kflib` before `tests.helpers` put tools/ on sys.path.
- Example pack `example-starter`: lint passed first try (golden-angle 16-tap spiral with `sqrt(max(..))`, `kfAspect`, `kfMirror`). Looked at the sheets: default row equals the input (amount 0), glow grows with amount/radius, transparent subject glows without dark fringes; at max radius the 16-tap spiral is visibly sparse (sparkle). Acceptable for the example; real packs should raise taps or add a second blur pass.
- ACTIONS (all verified): ci run success on first try (xvfb + libgl1 + libglu1 + libxi6 apt packages sufficient for headless-gl on ubuntu-24.04); simulate(approve=true) committed references/, screenshots/ and the index; release created tag example-starter-v1.0.0 with asset motionsalt.starter-1.0.0.kfplug (3235 bytes, zip root has manifest.json + effects/...) and committed the index. A second release dispatch for the same pack FAILED at "Release rules" (tag exists), i.e. immutability works. release-check also correctly blocked the first attempt until CHANGELOG had a `## 1.0.0` section.
- Test count: 82 (validators, lint, simulator, release rules, index).

## 2026-12-05 session 4 (REAL PHONE FEEDBACK)
- FAILURE on the phone (Victor's screenshot of the install dialog for MOTIONSALT Starter v1.0.0): Problems: `for loop condition must compare 'i' with a constant` at `effects/soft_glow/pass0.frag:41`. Warning only: `not verified by Keyflaw (no KeyflawX signature)` (harmless; plugins are free for now).
- ROOT CAUSE: session 1 "fixed" the skill's kfplug validator to accept `const int TAPS` loop bounds. That was WRONG: the skill's original validator demanded a numeric literal and the real app does too. The simulator (headless-gl, GLSL ES 1.00) accepts const-int bounds, so neither it nor my validator could catch this. Line 41 is in the staged (include-expanded) file.
- FIX: lint rule `loop-bound` now ERRORS unless the bound is a numeric literal (both formats, to be safe); glsl.Loop has a `literal` flag; example shader uses `i < 16`; regression test `test_const_int_bound_is_refused`; AGENTS.md updated. Example pack bumped to 1.0.1 / versionCode 2 (releases are immutable, so v1.0.0 stays as-is and is superseded).
- LESSON: the phone's validator is stricter than GLSL ES 1.00. Rules from the real app override the simulator. Add every phone-reported message here and as a lint rule.
- Only the first phone error is visible; further problems may appear after this one is fixed. Record them here when reported.
- ACTIONS (session 4): ci/simulate(approve)/release all success; release example-starter-v1.0.1 asset motionsalt.starter-1.0.1.kfplug verified to contain `i < 16`. CI on main HEAD 4ea82a3 green (workflow_dispatch; bot commits do not trigger push CI).

## 2026-12-08 MOTIONSALT Shakes round
- GitHub repository lookup returned HTTP 200 with and without authentication; authenticated metadata reports push access. Cloned existing `main` and read the original state and findings. The builder skill is already in the repo. This host does not require an applet.
- Input blocker: the only chat attachment is `keyflaw-categories-and-shakes-prompt.md`. An AI Drive filename search for `Shakes.zip` returned no matching files, and the repo tree has no `.ffx` files. Continue the category migration and work that does not need the binaries; don't claim recovered values or publish a conversion against guessed defaults.
