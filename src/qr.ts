import qrcode from 'qrcode-generator'

// A link as a QR code: `n` modules a side and `d`, one SVG path of the dark ones (viewBox -2 -2 n+4 n+4 leaves the quiet zone).
export function qrCode(url: string) {
  const q = qrcode(0, 'M')
  q.addData(/^https?:\/\//i.test(url) ? url : `https://${url}`)
  q.make()
  const n = q.getModuleCount()
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
  return { n, d }
}
