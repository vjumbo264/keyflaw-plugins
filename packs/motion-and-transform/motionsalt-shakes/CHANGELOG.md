# Changelog

## 2.1.0
- NEW **Duration (s)** slider on every effect: how long the shake lasts before it settles (ease-out). Defaults keep each original preset's length; **0 = never settles** (the "constant" shakes: Small Shake, Small Constent Shake, Turbulent 2 default to 0). Shake 3 also has **Settle After (s)** for its continuous shake layer.
- NEW **Motion Blur (%)** slider on every effect (default 100). Real temporal supersampling: 6-16 stratified, per-pixel jittered taps across the shutter (100 % = 1/48 s, up to 300 %), applied to the whole effect so shake, twitch, turbulence and ripple all blur correctly. 0 = off (single sample). Replaces the old ad-hoc slide blur.
- FIX **Warp Shake ripple** looked cartoonish: hard circular edge (50 px fade band) now a soft smootherstep fade (>= 35 % of the radius) with soft centre start; 4 rotated-grid taps remove stair-stepping; lighting is now Blinn-Phong highlights from the wave surface normal instead of a slope hack.
- Start Time (s) is now always shown.

## 2.0.0
- REDESIGN (owner request): this is a PACK OF PRESETS, not shake effects. 11 effects, one per original After Effects file, with the ORIGINAL NAMES: Shake 1, Shake 2, Shake 3, Small Shake, RGB Shake, Small Constent Shake (original spelling), Build Up Shake, Warp Shake, Turbulent 2, Xenoz Style Turb, Trurb Shake.
- Every look is baked into the shader. Only Amount (%), Speed (%) are exposed; one-hit presets also Start Time (s); Build Up Shake also Build Up Time (s). Defaults (100 %) reproduce the original preset.
- Removed the preset dropdown / tuning panels: switching to the 2nd+ preset did not work on the phone. Shake 1/2/3 are now one effect each with two passes (S_Shake or DissolveShake, then Twitch), matching the original effect stacks.
- Old effect ids ms_shake, ms_twitch, ms_dissolve_shake, ms_turbulent_shake, ms_warp_shake are gone (1.0.0 release stays untouched).

## 1.0.0
- Five effects with 11 named presets rebuilt from the AE shake presets.
