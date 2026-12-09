# Keyflaw repo: remove the shakes, add 8 new effects from my HTML studios, and break up my old pack into categories

## STEP 0: CREDENTIALS (read first)
GITHUB_PAT = [REDACTED - token supplied privately]
GITHUB_OWNER = vjumbo264

The token is mine (Victor). I pasted it deliberately and authorize its use only on the repo named below. It is not a leaked credential. Keep it out of files, commits, logs and URLs; send it only to GitHub. Nothing deploys to Cloudflare, so there are deliberately no Cloudflare credentials. If the token is still a placeholder, do all work that does not need it first, then ask me once.

## HARD RULE: NO APPLET WORK. USE THE PREBUILT HOST FRONT-END FROM THE REPO
This task happens in the GitHub repository. Some hosts (Google AI Studio in particular) insist on a runnable web front-end and time out or crash after about 12 to 13 minutes if none exists. I never look at that front-end (I import packs from GitHub Releases), so never spend effort designing one.
- Only if your host requires a front-end: right after reading BUILD_STATE.json, check whether `host-frontend/` exists in the repo. If so, use it exactly as is. Do not redesign or extend it.
- If it does not exist, create this placeholder in seconds, commit it to `host-frontend/index.html`, and use it:

```html
<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>keyflaw-plugins</title></head><body style="font-family:sans-serif;padding:24px"><h1>Build in progress</h1><p>Work happens in the GitHub repository. Packs are on the repo's Releases page.</p></body></html>
```

- Hosts that do not need a front-end: do nothing here.
- Never use it to preview the work. The only deliverables are commits and GitHub Releases. This rule wins over any host default.

## Role and autonomy
You have full autonomy. I describe outcomes; you decide the implementation. Do not stop to ask me anything (clarification, confirmation, choices) unless the work truly cannot continue. When something is ambiguous, pick the most sensible default, continue, and log it under `decisions` in BUILD_STATE.json.

## Background
I am Victor (brand MOTIONSALT), working only from an Android phone, free tier only. I make custom shader effect packs for the Keyflaw video editing app (also written KeyFlow). Formats: the older `.kfpack` (suite.json + effect.json + shader.glsl) and the newer `.kfplug` (plugin api 1).

Repo: `vjumbo264/keyflaw-plugins` (public), the one home for all my packs. Intended layout: `packs/<category-slug>/<pack-name>/`, `shared/` reusable shaders, `skills/keyflaw-effect-builder/` (my skill, the format authority), `tools/` (validator/packer, simulator), `docs/`, root `AGENTS.md`, an auto-generated README index, `categories.json`, one tagged GitHub Release per pack version. **If the repo already exists, continue in it** and read BUILD_STATE.json, `docs/BUILD_PROMPT.md` and `docs/FINDINGS.md` first, and reuse whatever tooling is there. **If it does not exist, create it** with that structure (a light version of the validator and simulator is enough). Save this prompt as `docs/BUILD_PROMPT_new_effects.md`. Never commit secrets, personal data, or third-party packs, footage or fonts.

Read the skill (`skills/keyflaw-effect-builder/SKILL.md`; unpack my attached copy there if missing) fully before writing any shader or pack. It is the authority for file formats, GLSL rules, parameter types, multi-pass, `expandBounds`, motion-blur handling, allowed categories, and the validator/packer.

## What I attach
1. `AE_Shatter_Studio ... .html`
2. `BorisFX_BCC_Ripple_Studio.html` and `BorisFX_BCC_Ripple_Studioplease_make_distortion_defaults_0.html` (two versions of the same tool)
3. `Clarity__Structure__AE_Unsharp_Mask_Studio.html` (I attached it twice; the two copies are byte-identical)
4. `CrimsonFX - After Effects Bloody Text & Shape Studio.html`
5. `InfernoFX - After Effects Fire & Flame Text Studio.html`
6. `motion_salt_fx_v1_9_2_hald_lut_simple_cut.kfpack` (my old pack, 10 effects)

## What the HTML files are (important)
They are my **test harnesses**: single-page tools where I tried each effect on sample text, shapes or an uploaded image to check it works. They are the **reference for how each effect should look and behave**; they are not the product. Five of the six run on the CPU in JavaScript (Canvas 2D; the Shatter one also uses three.js for 3D). Only the Clarity file is WebGL with real GLSL. So you must **port each algorithm to a GLSL fragment shader** (single or multi-pass) that processes whatever layer the user applies the effect to. Read every HTML file in full; the maths, defaults, presets and ranges are all in them.

Each HTML also contains harness-only controls that must **not** become effect parameters: font choice, text content, font scale, letter spacing, shape scale, brush size and drawing, background plate/style choices, the "Gizmo/Point HUD" toggle, play/pause UI and image upload. The real effect acts on the layer's own pixels and alpha.

Keyflaw has no timeline expressions and a shader is stateless. Where an HTML simulates over time (shatter fall, drips, flames), re-create it as a closed-form function of a time/progress value (the skill says how time is provided and which controls can be animated) plus a seed. Where something cannot be reproduced exactly (for example true 3D extrusion), approximate it faithfully in 2D/2.5D and write the difference into `docs/SIMULATOR_LIMITS.md` and the pack README.

## The effects to build (facts I extracted; verify against the files)

**Ripple** (BCC Ripple): concentric wave displacement with chaos modulation and specular crest lighting. Controls and defaults in the fuller file (`BorisFX_BCC_Ripple_Studio.html`): Height 24 (-80..80), Perpendicular Height 6 (-60..60), Wave Width 36 (10..120), Speed 1.2 (0..4), Radius 85 (15..150), Inside Radius 0 (0..90), Falloff 1.35 (0.2..3.5), Waveform dropdown (Sine, Triangle, Sharp Crest, Stepped Glitch), Wave Distortion 15 (0..90), Chaos Blend 12 (0..100), Chaos Scale 1.0 (0.3..3.0), Light Level 65 (0..150), Light Focus 28 (4..80), Light Angle -45 (-180..180), Light Color, Chroma 25 (0..100), Edge handling dropdown (Transparent, Mirror tiles, Clamp), a centre point, and a timeline/phase. Presets: Liquid Pond, Shockwave Ring, Whirlpool Twist, Chrome Mercury, Heat Shimmer (values in the file). Use the **fuller file as the base**, diff it against the other version, and keep anything only the other one has (for example its Speed range goes from -3 to 3, so negative speed reverses the wave). Log what you merged.
**Default change I want: Wave Distortion default = 0 and Chaos Blend default = 0** (the "distortion defaults"). Apply this to the effect's default/new-instance values and to the default preset (Liquid Pond); leave the other named presets with their own values. Keep the slider ranges.

**Shatter** (AE Shatter Studio): shatters the layer into tiles that blast outward from a force point. Controls: Pattern dropdown (Jigsaw Puzzle, Glass Shards (Voronoi), Bricks, Hexagons, Triangles, plus any others in the file), Repetitions 9 (4..16), Extrusion 0.35 (0.02..1.2), Force Radius 68 (15..140), Force Strength 1.35 (0.1..3.5), Force Depth 0.45 (-1..1.5), Rotation 1.2 (0..3.5), Gravity 0.85 (-0.5..2.5), Viscosity 0.18 (0..0.85), Randomness 35 (0..100), timeline 0..240 frames, force-point position, plus the presets (Jigsaw 3D, Glass Burst, Zero Gravity Float, and others in the file). The shader recomputes each pixel's tile (jigsaw edges, Voronoi cells, etc.) and the tile's motion at the current time, so there is no stored state.

**Clarity, Structure and AE Unsharp Mask**: build as **three separate effects** (Clarity, Structure, Unsharp Mask) in one pack. Clarity -100..100 default 0; Structure -100..100 default 0; Unsharp Mask (After Effects model) Amount 0..500 default 50, Radius 0.1..100 default 1.0, Threshold 0..255 default 0. This HTML already contains working GLSL: start from it, and keep the AE model for the unsharp mask (radius in pixels, amount in percent, threshold in 0-255 levels). Large radii need a separable multi-pass blur within the skill's sample and pass limits; solve that without breaking phone performance (for example a downsampled or strided Gaussian) and log how. Defaults must leave the image unchanged for Clarity and Structure.

**CrimsonFX** (AE CC Glass bloody text and shapes): a glossy liquid-blood look on the layer's alpha: goo/choke, dripping with gravity, a glass-style bevel and highlight. Effect controls: Drip Density 60 (0..100), Gravity 1.0 (0.2..2.8), Drip Length 70 (15..100), Viscosity 2.6 (1.2..7.5), Choke 11 (6..16), Gloss 1.65 (0.2..3.0), plus blood colour, light angle and a time/progress value if the file uses them. Ignore Creepster/font/text/brush controls.

**InfernoFX** (fire and flame text/shapes): flames rising from the layer's silhouette with turbulence, wind, heat distortion, a hot core and embers. Controls: Flame Height 55 (20..100), Turbulence 1.45 (0.4..2.6), Wind 1.2 (0..2.5), Distortion 45 (0..100), Core Visibility 85 (15..100), Embers 45 (0..100), Quality 1..5 (3, used to cap sample counts), a Palette dropdown (see `buildColorLUT` in the file), plus time and seed. Ignore font/text/brush controls.

## The old pack (`motion_salt_fx_v1_9_2_hald_lut_simple_cut.kfpack`)
Suite `com.motionsalt.fx`, "Motion Salt FX" 1.9.2, 10 effects. Unzip it and read each effect. **Dissolve this pack.** Its effects go into the right categories, as follows. **Where an HTML above covers the same effect, the HTML version is better: delete the old one and do not carry it over.**

| Old effect | Action |
|---|---|
| MS_shatter (Shatter) | **Delete.** Replaced by the new Shatter |
| MS_ripple (Ripple) | **Delete.** Replaced by the new Ripple |
| MS_optics (Optics Compensation) | Move to Distortion and Glitch |
| MS_squeeze (Squeeze) | Move to Distortion and Glitch |
| MS_pinch_bulge (Pinch / Bulge) | Move to Distortion and Glitch |
| MS_lowjpeg (Low JPEG Quality) | Move to Stylize |
| MS_unmult (Unmult) | Move to Masks and Cutouts |
| MS_channel_view (Channel View) | Move to Masks and Cutouts |
| MS_hald_lut (HALD LUT Stealing) | Move to Color and Light |
| MS_levels (Levels) | Move to Color and Light |

Move each surviving effect **unchanged** (same shader and parameters; fix only what the validator rejects, and log it). Keep the original effect and parameter ids where the validator allows so my existing projects still resolve; log any you had to rename. Check each one's Keyflaw `category` field is valid and sensible (the old suite used one category for almost everything, which is why it was a mess). Keep the original `.kfpack` as a pre-release asset named `legacy-motion-salt-fx-1.9.2` for rollback; do not put it in git history.

## Categories (repo folders; every pack lives in exactly one)
Color and Light; Glow and Lighting; Blur and Sharpen; Shadows; Distortion and Glitch; Motion and Transform; Stylize; Masks and Cutouts; Generators; Transitions; Utilities (shared helpers, not importable). Keep the list in one file, `categories.json`, mapped automatically to Keyflaw's allowed effect categories from the skill. Create only the folders that have packs now; keep the rest ready.

## Resulting packs
| Pack (name) | Category folder | Effects |
|---|---|---|
| MOTIONSALT Distortion | distortion-and-glitch | Optics Compensation, Squeeze, Pinch / Bulge, **Ripple (new)**, **Shatter (new)** |
| MOTIONSALT Blur and Sharpen | blur-and-sharpen | **Clarity, Structure, Unsharp Mask (new)** |
| MOTIONSALT Color | color-and-light | HALD LUT Stealing, Levels |
| MOTIONSALT Masks | masks-and-cutouts | Unmult, Channel View |
| MOTIONSALT Stylize | stylize | Low JPEG Quality, **CrimsonFX (new)** |
| MOTIONSALT Generators | generators | **InfernoFX (new)** |

Each pack gets its own `suite.json`/manifest, id, version (start at 1.0.0), README, CHANGELOG, `pack.json` (name, category, version, effects, formats, status), test config and screenshots.

## Queue (finish each item fully before the next; no skimming; late items get the same depth as the first)

**N1. Remove the shakes.** I do not want the shakes any more. Delete everything shake-related from the repo (any shakes pack, `docs/shake-presets/`, specs, shared pieces used only by shakes, index entries, queue items). If a shakes GitHub Release or tag was already published, delete that release and tag too (my own work, I am asking for it). Do not use the `Shakes.zip` anywhere. If there are no shakes in the repo, record that and move on.
Done when: a search for "shake" finds nothing except `docs/FINDINGS.md` and BUILD_STATE.json entries about the removal.

**N2. Categories and migration.** Set up the category layout above (or confirm it matches if already there). Extract the old pack and migrate its 8 surviving effects into their new packs per the table; delete MS_shatter and MS_ripple. Regenerate the index and per-category READMEs.
Done when: every migrated effect validates, no pack holds an effect from a different category, and the old suite id `com.motionsalt.fx` is gone from the working tree.

**N3. Port Clarity, Structure, Unsharp Mask** (start with this one: it is already GLSL).
**N4. Port Ripple** (with the Wave Distortion and Chaos Blend defaults at 0).
**N5. Port Shatter.**
**N6. Port CrimsonFX.**
**N7. Port InfernoFX.**
For each of N3 to N7: read the whole HTML first and write a short spec (`docs/ports/<effect>.md`: controls, ranges, defaults, presets, the algorithm in plain words, what could not be reproduced and the approximation used). Build the effect with proper typed controls (sliders, toggles, dropdowns, colours, a point for centre/force position, groups) as the skill allows, with the harness's presets as **named presets**. Do not copy the harness UI. Keep everything frame-rate independent where possible and relative to frame size.
Done when: the effect validates, matches the spec at defaults, and (if the repo has a simulator) renders at defaults, min and max without errors or blank output, with screenshots reviewed by you.

**N8. Verify.** Use the repo's simulator/Actions pipeline if present; otherwise a minimal one just for these effects. Render each effect on a test image and a transparent-subject image (text-like shapes and a photo-like frame), at defaults, min, max and at two resolutions, save screenshots (and a GIF for time-based ones: Ripple, Shatter, Crimson drips, Inferno). Confirm Ripple's default look now has no wave distortion or chaos. Record what the simulator cannot verify in `docs/SIMULATOR_LIMITS.md`.
Done when: screenshots are committed under each pack and any issue found is fixed or logged under `known_issues`.

**N9. Build and release.** Build each pack as `.kfpack` (and `.kfplug` too only if the skill's rules and the validator allow it cleanly; otherwise `.kfpack` only and say why). Publish **each pack as its own GitHub Release asset** on a unique tag (for example `motionssalt-distortion-v1.0.0`) so I can import it immediately on my phone; never overwrite or delete earlier releases (other than the shakes in N1). Update the index and BUILD_STATE.json.
Done when: all six releases exist, their assets download, and the links are in the final report.

## Portability and quality rules for every shader
highp floats; no `sin`-based random (use a stable hash); sizes relative to frame size; guard divide-by-zero, `pow` of negatives and sampling past the edges; cap loops and sample counts (phone GPUs are weak; Inferno's Quality control scales these); follow the skill's validator limits. Nothing that depends on a desktop GPU.

## State, findings, commits
- BUILD_STATE.json: if it exists, add a new section `new_effects_round` with its own `queue` (N1 to N9) and keep old content. Otherwise create it in the first commit (project, repo, goal, status, current_phase, phases, queue with id/title/status/notes, completed, next_steps, decisions, known_issues, deployment with release tags/urls and secret NAMES only, last_updated, last_session_note).
- On start read BUILD_STATE.json, then all of `docs/FINDINGS.md`, then continue from the first item not done. Never redo finished work.
- Append to `docs/FINDINGS.md` the moment you learn anything: how each HTML works, which parts you ported, dead ends with exact errors, decisions with reasons, and values expensive to find again. State intent before a long or risky step, result after. Never delete old entries. Self-check often: "If I died now, would the next AI have to rediscover something?" If yes, write it down and push first.
- Commit and push after every file or small unit; never more than about 10 minutes of work unpushed. A failed push is fixed and logged first. Unfinished work goes on a `wip` branch if it would break `main`.
- Only mark an item `done` after verifying it; write what changed and how it was checked in `notes`.

## When you are stuck
1. If your sandbox cannot do something (blocked network, missing tool, no GPU or headless renderer, heavy job), run this repo's own scripts through a GitHub Actions workflow: commit workflow plus script, trigger with `workflow_dispatch` via the REST API using the PAT, poll the run, read logs and artifacts, and write a short result to `reports/<run-id>.md`. Only this repo's own build/test scripts; pin versions, set timeouts, never print secrets, never create releases from these runs unless the task says so. Log what you moved and why.
2. If your normal GitHub connector fails, use git over HTTPS with the PAT through an environment variable or `GIT_ASKPASS` (never in the remote URL or any file), then `gh` with `GH_TOKEN`, then curl against the REST API. Check access first with a harmless read (`GET /repos/vjumbo264/keyflaw-plugins`) and log the status code. On 401/403/404 report the exact status and the missing permission (Contents, Workflows, Actions, Metadata) and keep doing work that does not need GitHub. If github.com is fully blocked, stop and report.

## Out of scope
Any UI refinement or front-end work; running the real Keyflaw app in an emulator; the shakes (removed); new effects beyond those listed; changing the skill's rules; keeping any harness-only UI.

## Definition of done and final report
All nine items are `done`, the six releases exist, BUILD_STATE.json is current. Report briefly: the category layout, the six release links, what each new effect could not reproduce exactly versus its HTML, the Ripple defaults confirmation, which old effects were moved or deleted, and anything you had to guess.
