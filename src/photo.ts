// A photo from the picker as a canvas no bigger than `max` px on its longer side. Phones differ, so it is opened up to
// three ways: as it is; asked for at the smaller size (a 50 or 200 megapixel photo is too big to open whole on many
// Android phones, which say "The source image could not be decoded"); and as an <img>, which some browsers open when
// the first two cannot. Throws 'unreadable-photo' when none works (a HEIC photo in Chrome, a damaged file), and
// 'no-canvas' when the phone has no memory left for the canvas.
export async function openPhoto(file: Blob, max: number) {
  const draw = (img: CanvasImageSource, w: number, h: number) => {
    const k = Math.min(1, max / Math.max(w, h))
    const c = document.createElement('canvas')
    c.width = Math.round(w * k)
    c.height = Math.round(h * k)
    const ctx = c.getContext('2d')
    if (!ctx) throw new Error('no-canvas')
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c
  }
  for (const resize of [{}, { resizeWidth: max, resizeQuality: 'high' as const }]) {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image', ...resize }).catch(() => null)
    if (!bmp) continue
    try {
      return draw(bmp, bmp.width, bmp.height)
    } finally {
      bmp.close()
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    if (await img.decode().then(() => true, () => false)) return draw(img, img.naturalWidth, img.naturalHeight)
  } finally {
    URL.revokeObjectURL(url)
  }
  throw new Error('unreadable-photo')
}
