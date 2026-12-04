// How clips look, shared by the composer, the clip dialog and the clip editor.

/** Short names for the layouts, for the small layout pictures. */
export const LAYOUT_SHORT: Record<string, string> = { blur: "Blurred fill", zoom: "Zoomed in", crop: "Fill screen", gameplay: "Gameplay + facecam", split: "Split screen" }

/**
 * How each caption style really looks (Q-03), taken from studio/render.py STYLES. The renderer writes colours as
 * ASS &HBBGGRR, so its "00F0FF" is RGB #FFF000. These are the clips' own colours, not the app palette. `size` and
 * `outline` are in pixels of the 1080-wide clip, `per` is how many words a caption shows at most, `strong` the colour of
 * a highlighted word while it is not being said (the clip editor uses them).
 */
export const CAPTION_LOOK: Record<string, { font: string; hl: string; strong: string; upper: boolean; size: number; outline: number; per: number }> = {
  bounce: { font: "font-poppins font-extrabold", hl: "#FFF000", strong: "#7CFF6B", upper: true, size: 132, outline: 7, per: 3 }, // Poppins ExtraBold, active 00F0FF, strong 6BFF7C
  hype: { font: "font-anton", hl: "#FF3C3C", strong: "#FFD700", upper: true, size: 152, outline: 7, per: 2 }, //                    Anton, active 3C3CFF, strong 00D7FF
  clean: { font: "font-poppins font-extrabold", hl: "#FFD76B", strong: "#3EE0CF", upper: false, size: 100, outline: 5, per: 4 }, // Poppins ExtraBold, active 6BD7FF, strong CFE03E
}
