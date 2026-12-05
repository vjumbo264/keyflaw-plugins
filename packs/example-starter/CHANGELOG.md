# Changelog

## 1.0.0
- First release. `warmth`: single-pass warm/cool tint (premultiplied-safe).
- `soft_glow`: two-pass highlight glow (quarter-size spiral blur, then composite using `uPrev` and `uOriginal`); the blur pass is skipped while Amount is 0.
