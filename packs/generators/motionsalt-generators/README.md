# MOTIONSALT Generators

InfernoFX turns the current layer's alpha into an animated flame silhouette, smoke glow, and embers. Choose Custom to adjust the flame sliders, or select one of the four studio presets. Speed 0 freezes the effect; Flip Vertical corrects reversed layer orientation. For a defined silhouette, use a transparent full-frame or padded layer. Fully opaque footage supplies fuel across the frame.

Install the `.kfplug` in **Keyflow → Settings → Plugins → Install from file**. Plugin API 1 clips the output to the layer's available render bounds. The shader approximates the studio's stateful fluid and particles; it has no mouse interaction or drawing tools. See [the port spec](../../../docs/ports/inferno.md) for settings and differences.
