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
