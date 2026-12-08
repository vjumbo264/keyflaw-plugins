# Keyflaw repo: categorise everything, then convert my After Effects shakes into Keyflaw packs

## STEP 0: CREDENTIALS (read first)
GITHUB_PAT = <REDACTED>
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
I am Victor (brand MOTIONSALT), working only from an Android phone, free tier only. I make custom shader effect packs for the Keyflaw video editing app (also written KeyFlow). Formats: the older `.kfpack` (suite.json + effect.json + shader.glsl) and the newer `.kfplug` (plugin api 1: manifest.json + effect.json + .frag files).

Repo: `vjumbo264/keyflaw-plugins` (public). It is the one home for all my packs. It was designed to contain: `packs/<name>/`, `shared/` reusable shaders, `skills/keyflaw-effect-builder/` (my skill, the format authority), `tools/` (validator/packer, simulator), `docs/`, a root `AGENTS.md`, an auto-generated README index, and one tagged GitHub Release per pack version. **If the repo already exists, continue in it** and read its BUILD_STATE.json, `docs/BUILD_PROMPT.md` and `docs/FINDINGS.md` first. **If it does not exist, create it** with that structure, with this prompt saved as `docs/BUILD_PROMPT_shakes.md`. Never commit secrets, personal data, or third-party packs, footage or fonts.

I attach `Shakes.zip` (11 After Effects `.ffx` animation presets) and my `keyflaw-effect-builder` skill. **Read the skill fully before writing any shader or pack**; follow it for formats, GLSL rules, parameter types, multi-pass, `expandBounds`, motion-blur handling and the validator/packer. If the skill is not in the repo yet, unpack the attached copy into `skills/keyflaw-effect-builder/`.

## Facts about the attached files
`.ffx` files are After Effects effect presets (binary, RIFX container; parameter names are readable as strings). I inspected them; this is what I found. Verify and go deeper yourself.

| File | What it contains |
|---|---|
| `shake 1.ffx`, `small shake.ffx` | Boris FX Sapphire **S_Shake** effect (Amplitude, Frequency, Drift, Behaviour, Ease In/Out, per-channel Amplitude/Phase for Red/Green/Blue, Color Amount/Randomize, Light Amount, Motion Blur Length, Blur Amount/Aspect/Boost/Tint/Opacity/Holdout, Mocha, Crop, mask fields) |
| `shake 2.ffx`, `shake 3.ffx` | Sapphire **S_DissolveShake** (same family of controls plus dissolve behaviour). The two files are the same size; they probably differ only in values. Diff them. |
| `Turbulent 2.ffx`, `Xenoz style turb.ffx`, `trurb shake.ffx` | Native AE **Turbulent Displace** (one or more instances, with Displacement, Amount, Size, Offset, Evolution style params and keyframes). |
| `build up shake.ffx`, `rgb shake.ffx`, `small constent shake.ffx`, `warp shake.ffx` | Larger presets built around a **blur/twitch** parameter family ("Blur Twitches [sec]", Blur Amount, Boost, Holdout, Transfer Mode, "Mirror / Tile / Ignore / Expand" edge handling). The host effect name was not readable from strings; identify it, plus any extra effects stacked in them (warp, RGB split etc.). |

Many of these presets rely on **keyframes and expressions** (wiggle-style randomness, ramps for build-up). A Keyflaw pack has no timeline expressions, so the behaviour must be re-created in the shader from the time/frame uniform, and from parameters the user can animate in Keyflaw.

I cannot send screenshots, and you cannot see my chat. Everything you need is in this file and the attachments.

## Queue (finish each item fully before the next; no skimming; late items get the same depth as the first)

**C1. Category system (do first).** Organise the repo by these 11 categories, each a folder of packs, with each pack in exactly one:
1. Color and Light (grading, tint, exposure, curves, CC looks, gradient remap)
2. Glow and Lighting (glow, light sweep, edge light, backlight/rim light, flares, haze)
3. Blur and Sharpen (blurs, unsharp mask, sharpen, motion trails)
4. Shadows (drop, long/sun, shadow composite)
5. Distortion and Glitch (warp, ripple, chromatic aberration, RGB split, glitch)
6. Motion and Transform (shake, zoom, spin, slide, split layer)
7. Stylize (halftone, pixelate, grain, VHS, outlines, textures)
8. Masks and Cutouts (shape masks, keying, channel view)
9. Generators (shapes, gradients, particles, text explosion)
10. Transitions (wipes, flashes, morphs)
11. Utilities (shared helper shaders and test tools, not importable)

Layout: `packs/<category-slug>/<pack-name>/`. Each pack has `pack.json` (name, category, version, effect list, formats built, status), README, CHANGELOG, source, test config, screenshots. Keep the category list in one file (`categories.json`) so it can be edited later. Map each repo category automatically to one of Keyflaw's own effect categories (the skill lists the allowed ones; every effect file must use an allowed value). Generate a root README index and a README per category (pack, effects, version, screenshot, download link, status: "passed simulation" or "confirmed on phone"; only I set the latter). Updating a pack means bumping its version, adding a CHANGELOG line, and releasing a new tag; never overwrite or delete an earlier release or asset. If packs already exist in the repo, move them into the right category without losing history, and record any whose category you had to guess.
Done when: a fresh agent can add or update a pack from AGENTS.md alone, and the index regenerates from the pack files.

**C2. Analyse the 11 presets.** Parse each `.ffx` (write a small Python reader for the RIFX/tdb4 structure, or use strings plus careful inspection). For each file write a spec in `docs/shake-presets/<file>.md`: every effect in it, every parameter with default/keyframed values and ranges, any expressions, and what it does visually. Research the public documentation of the Sapphire effects and AE's Turbulent Displace to understand the exact behaviour; re-implement from understanding and the documented maths, never copy proprietary code. Say plainly in the spec what is unknown. Do not commit the `.ffx` files themselves to the public repo (they are not mine to republish); keep only your own written specs.
Done when: every file has a spec and the unidentified host effect in the four "blur/twitch" presets is named, or clearly marked unconfirmed with your best evidence.

**C3. Shared building blocks.** Before the packs, put reusable pieces in `shared/`: a stable hash/noise (no `sin`-based hash), smooth and wiggle-style time noise with controllable frequency and seed, easing (ease in/out), displacement and edge handling (mirror, tile, clamp, expand), per-channel offset sampling for RGB split, and a directional/radial blur helper with a capped sample count. Document each.
Done when: the shared pieces compile and are used by the packs below rather than copied.

**C4. Convert the shakes.** One pack named `MOTIONSALT Shakes` in `Motion and Transform` (put any pure-distortion effect in `Distortion and Glitch` as its own pack if that is cleaner; your call, logged). Create one Keyflaw effect per distinct preset behaviour, not one per file where files only differ by values: for those, make the values **named presets** inside the effect (the skill covers `presets`). Cover: Sapphire-style Shake, Dissolve Shake, Turbulent Displace shake (the three Turbulent files are variants), the RGB shake, the small constant shake, the build-up shake (a ramping intensity over a duration parameter), and the warp shake. Expose the original controls the user would tune (amplitude, frequency, drift/behaviour, ease in/out, per-channel amplitude and phase, motion blur length/amount, edge mode, seed, and so on) using proper typed controls (sliders, toggles, dropdowns, groups) as the skill allows, not sliders only. Keep the original defaults so each preset looks like the AE one at default. Keep everything frame-rate independent where possible and stable at any resolution (sizes relative to the frame).
Done when: every effect passes the validator, every file's look is reproducible via a preset, and `docs/shake-presets/MAPPING.md` lists each AE parameter and where it went (or why it was dropped).

**C5. Verify.** Use the repo's simulator/Actions pipeline if it exists (render each effect at defaults, min and max, on test images and a few video-like frames; save screenshots and a GIF per effect; fail on compile errors, blank or NaN-looking output). If the simulator does not exist yet, do a minimal version just for these effects rather than building a framework. Review the screenshots yourself against the specs. Record what the simulator cannot verify (phone GPU, preview vs export, motion blur) in `docs/SIMULATOR_LIMITS.md`.
Done when: screenshots/GIFs are committed under each pack and reviewed, and any issue found is fixed or logged under `known_issues`.

**C6. Build and release.** Build the `.kfpack` (and the `.kfplug` too if the skill's rules and the validator allow it cleanly; otherwise `.kfpack` only and say why). Publish each as a **GitHub Release asset** on a new unique tag (for example `motionssalt-shakes-v1.0.0`) so I can import it straight from my phone. Update the index and BUILD_STATE.json.
Done when: the release exists, the asset downloads, and the link is in the final report.

## Portability and quality rules for every shader
highp floats; no `sin`-based random; sizes relative to frame size, not fixed pixels; guard divide-by-zero, `pow` of negatives, and sampling past the edges; cap loops and sample counts (phone GPUs are weak); follow the skill's validator limits. Avoid anything that depends on a desktop GPU.

## State, findings, commits
- BUILD_STATE.json: if it exists, add a new section `shakes_round` with its own `queue` (C1 to C6) and keep the old content. If not, create it in the first commit with: project, repo, goal, status, current_phase, phases, queue (id/title/status/notes), completed, next_steps, decisions, known_issues, deployment (release tag/urls; secret NAMES only), last_updated, last_session_note.
- On start read BUILD_STATE.json, then all of `docs/FINDINGS.md`, then continue from the first item not done. Never redo finished work.
- Append to `docs/FINDINGS.md` the moment you learn anything: what each preset really does, tool commands that worked, dead ends with the exact error, decisions with reasons, and expensive-to-find values. State intent before a long or risky step, result after. Never delete old entries. Self-check often: "If I died now, would the next AI have to rediscover something?" If yes, write it down and push first.
- Commit and push after every file or small unit; never more than about 10 minutes of work unpushed. A failed push gets fixed and logged first. Unfinished work goes on a `wip` branch if it would break `main`.
- Only mark an item `done` after verifying it; write what changed and how it was checked in `notes`.

## When you are stuck
1. If you cannot do something in your sandbox (blocked network, missing tool, no GPU or headless renderer, heavy job), run the repo's own scripts through a GitHub Actions workflow: commit workflow plus script, trigger it with `workflow_dispatch` via the REST API using the PAT, poll the run, read logs and artifacts, and write a short result into `reports/<run-id>.md`. Only this repo's own build/test scripts; pin versions, set timeouts, never print secrets, never create releases from these runs unless the task says so. Log what you moved and why.
2. If your normal GitHub connector fails, use git over HTTPS with the PAT via environment variable or `GIT_ASKPASS` (never in the remote URL or any file), then `gh` with `GH_TOKEN`, then curl against the REST API. Check access first with a harmless read (`GET /repos/vjumbo264/keyflaw-plugins`) and log the status code. On 401/403/404 report the exact status and the missing permission (Contents, Workflows, Actions, Metadata) and keep doing work that does not need GitHub. If github.com is fully blocked, stop and report.

## Out of scope
Any UI refinement or front-end work; running the real Keyflaw app in an emulator; new effects beyond the shakes; changing the skill's rules; converting other AE presets.

## Definition of done and final report
All six items are `done`, the release exists, and BUILD_STATE.json is current. Report briefly: the category layout, the release link, what each preset became, what could not be verified without my phone, and anything you had to guess.
