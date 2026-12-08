# After Effects → Keyflaw: provisional mapping

No `.ffx` was available in this session. These are proposed controls, not actual preset values, and no mapping row asserts the control is enabled in a particular preset. Don't commit the original binaries or unreviewed string dumps to the public repo.

| Source control or role | Proposed Keyflaw treatment |
|---|---|
| Global Amount/Amplitude; Frequency/Speed | UV-relative amplitude and cycles/events per second, with speed 0 stopping animation. Record source units before converting. |
| X/Y/Z/Tilt Rand and Wave amplitude/frequency/phase | Map to separate controls where the `.ffx` demonstrates meaningful use; position in aspect-corrected units, zoom as a ratio and tilt/phase in turns. Model keyed curves or expressions only after inspecting their actual values. |
| Drift, Behaviour, Ease In/Out, RNG seed | Seeded continuous or pulse envelopes with typed behavior choice, drift blend and adjustable ease windows; not a clone of a vendor RNG. |
| RGB offsets and phases; Color Amount/Randomize; Light Amount | Channel-specific coordinate sampling, optional color and exposure; only expose controls if the real stack needs them. Preserve premultiplied RGBA on transparent edges. |
| Motion Blur Length; Blur Amount, Aspect, Boost, Tint, Opacity, Threshold/Holdout, Transfer Mode | Distinguish temporal shutter taps from spatial blur. Convert units after evidence; approximate tint/composite in premultiplied space. Expose transfer modes only when implementable and verified. |
| Edge Mirror / Tile / Ignore / Expand; Crop | Mirror and tile via bounded UV; distinguish clamp from transparent outside source. Actual geometry expansion requires `.kfpack` `expandBounds` and an on-device check, unavailable to plugin api 1. |
| Auto Trans, Dissolve Percent, Dissolve Speed; foreground/background | Vendor effect has two independent clips. Api 1 exposes only this layer or pass textures; use a matching shake on both layers plus an editor crossfade if the real preset needs both clips. Do not call a one-input effect an exact transition. |
| Turbulent Displace type, Amount, Size, Offset, Complexity, Evolution, Cycle, Seed, Pinning, Resize Layer | Approximate a seedable multiscale noise warp. Map offsets to a point, evolution to continuous phase (not wrapped unless cycling is on), pinning to edge masks, and verify expansion separately. |
| Twitch Blur/Slide/Scale/Light/Color/Time operators, enable flags and rate | Video Copilot Twitch is a candidate, not a verified match. A shader can emulate spatial moves/exposure but not random access to earlier or later source frames through the documented inputs. |
| Mocha and AE masks; expressions | External masks, tracker bindings and arbitrary AE expression execution are not available. Record specific dependencies first and map to editor keyframes/masks or document omissions. |
| Build-up | Provide a duration and onset/ramp controls; choose the actual curve and timing only after recovering the source. |

## Intake once the binaries are available

1. Extract to a private directory outside the repo. Run `python3 tools/inspect_ffx.py /private/presets/*.ffx`, and `python3 tools/inspect_ffx.py --compare '/private/presets/shake 2.ffx' '/private/presets/shake 3.ffx'`. The tool inventories standard RIFF/RIFX chunks and visible strings and compares aligned byte offsets. It does not interpret proprietary values or prove an effect is enabled.
2. For each file, identify match names, effect order and any active nested properties. Distinguish vendor controls/defaults from the saved `.ffx` values. Recover units, timebase, interpolation and dependencies separately. Flag unknowns rather than guessing opaque floats or expression text.
3. Group confirmed value-only variants into named presets. Define samples of the expected setup, peak and tail; run the Keyflaw simulator with matching time/duration and fixtures. Phone preview/export still requires separate confirmation.
