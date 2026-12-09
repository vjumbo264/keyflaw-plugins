# MOTIONSALT Blur and Sharpen

Three separate effects ported from the Clarity / Structure / AE Unsharp Mask studio (`.kfpack`, single pass each):

| Effect | Controls |
|---|---|
| Clarity (`MS_clarity`) | Clarity -100..100 (0 = unchanged) |
| Structure (`MS_structure`) | Structure -100..100 (0 = unchanged) |
| Unsharp Mask (`MS_unsharp_mask`) | Amount 0..500 %, Radius 0.1..100 px, Threshold 0..255 |

Spec and differences from the HTML: `docs/ports/clarity-structure-unsharp.md`.

Limits: Unsharp Mask above about 1.4 px radius is a strided, jittered Gaussian (49 taps), not the exact two-pass blur of the harness; very high Amount with a big Radius can look grainy. Format is `.kfpack` because a pass cannot read the original clip there.
