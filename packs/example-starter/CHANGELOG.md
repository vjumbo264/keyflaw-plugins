# Changelog

## 1.0.1
- FIX: `soft_glow` blur loop used `const int TAPS`; Keyflaw on the phone refused it ("for loop condition must compare 'i' with a constant"). The bound is now the literal `16`. 1.0.0 cannot be installed; use 1.0.1.

## 1.0.0
- First release. `warmth`: single-pass warm/cool tint (premultiplied-safe).
- `soft_glow`: two-pass highlight glow (quarter-size spiral blur, then composite using `uPrev` and `uOriginal`); the blur pass is skipped while Amount is 0.
