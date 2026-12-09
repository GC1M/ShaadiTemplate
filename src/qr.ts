import qrcode from 'qrcode-generator'

// Any text as a QR code drawn as one SVG path (one 1x1 square per dark module), n modules a side.
// Shared by the card's website QR (card/Card.tsx) and a website's shagun QR (site/shared.tsx).
export function qrPath(text: string) {
  const q = qrcode(0, 'M')
  q.addData(text)
  q.make()
  const n = q.getModuleCount()
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
  return { n, d }
}
