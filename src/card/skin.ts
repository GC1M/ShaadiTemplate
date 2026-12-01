// Skin colour on a design whose couple are photo heads (card/faces.ts): the sample couple's skin wherever it shows on
// the artwork and through the video (hands, arms, neck) is turned to the family member's own tone, as their face is.

// sRGB (0 to 255) to CIE Lab and back: lightness apart from colour, so skin can be made lighter or darker without its
// own hue changing.
const lin = (v: number) => ((v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92)
const curve = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
export const toLab = (r: number, g: number, b: number) => {
  const [R, G, B] = [lin(r), lin(g), lin(b)]
  const [x, y, z] = [curve((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), curve(0.2126 * R + 0.7152 * G + 0.0722 * B), curve((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089)]
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const straight = (t: number) => (t > 0.2069 ? t ** 3 : (t - 16 / 116) / 7.787)
const gamma = (v: number) => 255 * (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v)
export const toRgb = (L: number, a: number, b: number) => {
  const y = (L + 16) / 116
  const [X, Y, Z] = [0.9505 * straight(y + a / 500), straight(y), 1.089 * straight(y - b / 200)]
  return [gamma(3.2406 * X - 1.5372 * Y - 0.4986 * Z), gamma(-0.9689 * X + 1.8758 * Y + 0.0415 * Z), gamma(0.0557 * X - 0.204 * Y + 1.057 * Z)]
}

// The body under a face at [x, y] (the eyes' midpoint) and `w` px cheek to cheek, as [left, top, width, height]: from
// the chin down past the hands, wide enough for the arms through the video.
export const bodyBox = (x: number, y: number, w: number) => [x - 2.1 * w, y + 0.75 * w, 4.2 * w, 3.85 * w]

// The sample's skin in `px` turned to the family member's. tone: the sample's skin (L, a, b), then how far it moves
// to become theirs (faces.ts). Skin is told from clothes, paper and hair by its colour alone (shaded skin counts, so
// lightness matters little). clear: everything that is not skin is left see-through, for a layer over the artwork.
export function retone(px: ImageData, tone: number[], clear = false) {
  const d = px.data
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]]
    let w = 0
    // (Skin is always redder than green and greener than blue: most px drop out here, before the costly part.)
    if (r > g + 8 && g > b && r > 70) {
      const lab = toLab(r, g, b)
      w = Math.min(1, Math.max(0, (13 - Math.hypot((lab[0] - tone[0]) / 5, lab[1] - tone[1], lab[2] - tone[2])) / 5))
      if (w) {
        // Skin in shadow takes less of the colour: the full change there turns it red.
        const dim = Math.min(1, lab[0] / tone[0])
        const rgb = toRgb(Math.min(100, Math.max(0, lab[0] + tone[3])), lab[1] + dim * tone[4], lab[2] + dim * tone[5])
        for (let c = 0; c < 3; c++) d[i + c] = clear ? rgb[c] : d[i + c] + w * (rgb[c] - d[i + c])
      }
    }
    if (clear) d[i + 3] = w * 255
  }
  return px
}
