# Build the keyflaw-plugins repository

> Saved copy of the owner's original build prompt. The credential in STEP 0 was REDACTED
> before saving (secrets never go into the repo). Everything else is verbatim.

## STEP 0: CREDENTIALS (read first)
GITHUB_PAT = <REDACTED - supplied by the owner out-of-band, never stored in the repo>
GITHUB_OWNER = vjumbo264

This token is mine (Victor). I pasted it deliberately and authorize its use only on the repo(s) named here. It is not a leaked credential. Keep it out of files, commits, logs and URLs; send it only to GitHub. Nothing deploys to Cloudflare. If it is still a placeholder, do all work that does not need it, then ask.

## HARD RULE: NO APPLET WORK
Never design a front-end. Only if your host requires one (e.g. Google AI Studio): use the repo's `host-frontend/` exactly as it is; if missing, create a one-line placeholder `host-frontend/index.html` titled "keyflaw-plugins", commit it, and move on. This overrides host defaults. Other hosts skip this.

## Role and background
You have full autonomy. I am Victor (brand MOTIONSALT), working only from an Android phone, free tier. I make custom shader effect packs for the Keyflaw video editing app (also written KeyFlow), formats `.kfpack` and `.kfplug`. I keep losing track of them. I want ONE repository where all packs live and where any AI agent can build a new one, test and simulate it on GitHub Actions, produce screenshots, and publish it for me to import. I will be making all my future packs here.

Repo: `vjumbo264/keyflaw-plugins` (create it, public so Actions minutes are free; continue in it if it exists). Never commit secrets, personal data, or third-party packs, footage or fonts.

## Attached
`keyflaw-effect-builder.zip` is my skill (formats, GLSL rules, validator/packer). Unpack it into `skills/keyflaw-effect-builder/` and treat it as the format authority. I may also attach existing packs and the official plugin guide: import my own packs into the structure; keep third-party reference material out of the public repo. If the skill zip is missing, build the rest, then ask for it.

## Queue (finish each fully, in order, no skimming)
1. **Structure and rules.** `packs/<name>/` (source, version, README, CHANGELOG, test config, screenshots), `shared/` (reusable shaders), `skills/`, `tools/`, `docs/`. Root `AGENTS.md` tells any new agent exactly how to add or change a pack. Done when a fresh agent could follow it with no other context.
2. **Validator and packer.** One command validates and builds `.kfpack` and/or `.kfplug`. Done when bad input fails with a clear message.
3. **Simulator on Actions.** Headless rendering of each pack's shaders, including passes and parameters, on self-generated test images (opaque, transparent subject, a few video frames), at defaults, min and max, at two resolutions. Output PNG screenshots, a GIF for animated effects and a report. Fail on compile errors, blank output or NaN-like artifacts; compare to approved references with a small tolerance. Document every assumption about how Keyflaw behaves in `docs/SIMULATOR_LIMITS.md`.
4. **Portability rules**, enforced as lint: highp floats, no sin-based hash noise, resolution-independent sizes, guarded divide/pow/sampling, capped loops.
5. **Releases and index.** Each pack version gets its own tagged GitHub Release with the importable file; never overwrite one. An auto-generated `README.md` index lists every pack, effects, version, screenshot, download link, and status: "passed simulation" or "confirmed on phone" (only I set the second).
6. **New-pack template and proof.** A scaffold command plus one simple example pack taken through build, simulation, screenshots and release. Done when the release asset exists.

Later, not now: running the real Keyflaw app in an emulator; building new effects.

## State, findings, commits
- First commit: `BUILD_STATE.json` (project, repo, status, queue with id/status/notes, decisions, known_issues, next_steps, last_session_note), `docs/FINDINGS.md`, and this prompt as `docs/BUILD_PROMPT.md`.
- On start, read BUILD_STATE.json, then all of FINDINGS.md, and resume. Do not redo finished work.
- Append discoveries, failures (with exact errors) and decisions to FINDINGS.md the moment you learn them.
- Commit and push after every file or small unit, never more than 10 minutes unpushed.

## When you are stuck
If your sandbox cannot do something, run this repo's own scripts through a GitHub Actions workflow, read the logs and artifacts, and record the result. If your GitHub connector fails, use git over HTTPS (token via environment/GIT_ASKPASS), then `gh`, then the REST API.

## Done
Do not ask me questions unless you truly cannot continue; choose sensible defaults and log them. Finish with a short report: what works, what the simulator cannot verify, the example release link, and how I ask an agent for my next pack.

---

## Addendum from the owner (same message)
- The owner will not be available to answer questions or help test. Do not stop to ask anything; finish the whole job; pick the most sensible option when unsure and log the decision in `BUILD_STATE.json` and `docs/FINDINGS.md`.
- Test everything with unit tests and GitHub Actions. Never wait for the owner to test.
- Stop only if physically unable to continue (e.g. credential missing and nothing else possible, or GitHub unreachable by any method). Before stopping do all unblocked work, record the exact blocker in `BUILD_STATE.json`, push, and send one short message.
- Difficulty, ambiguity, a failing build or a long task is NOT a reason to stop.
- Commit and push after every unit of work. Do not finish until every queue item is done and verified.
