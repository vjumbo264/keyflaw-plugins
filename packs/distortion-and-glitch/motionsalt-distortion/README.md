# MOTIONSALT Distortion

Optics Compensation, Squeeze and Pinch / Bulge (moved unchanged from the old Motion Salt FX pack); Ripple and Shatter are ported from the owner's HTML studios in later steps.

Format: `.kfpack` (see docs/FINDINGS.md, 2026-12-09, for why not `.kfplug`).
Effect ids kept from the old pack: MS_optics, MS_squeeze, MS_pinch_bulge.

## Migration notes
- Shaders are byte-for-byte the old ones except `// kf-lint-ignore: <rule> <reason>` comment lines inserted so this repo's portability lint accepts code that already ran on the phone. No logic was changed.
- Each effect's `category` was set to this pack's shelf; the old pack put almost everything on one shelf.
- Parameters, keys, ranges and defaults are unchanged.
