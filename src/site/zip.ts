// A zip with the files stored as they are (no compression: photos are JPEGs already), so no library is needed.
const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})
const crc32 = (b: Uint8Array) => {
  let c = ~0
  for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8)
  return ~c >>> 0
}

export function zip(files: { name: string; data: Uint8Array }[]) {
  const parts: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  const u = (n: number, size: 2 | 4) => new Uint8Array(size === 2 ? [n & 255, (n >> 8) & 255] : [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255])
  const cat = (...xs: Uint8Array[]) => xs.flatMap((x) => [...x])
  for (const f of files) {
    const name = new TextEncoder().encode(f.name)
    const crc = crc32(f.data)
    // Version 20, flag 0x800 (UTF-8 names), method 0 (stored), time and date 0.
    const common = [u(20, 2), u(0x800, 2), u(0, 2), u(0, 2), u(0x21, 2), u(crc, 4), u(f.data.length, 4), u(f.data.length, 4), u(name.length, 2), u(0, 2)]
    parts.push(new Uint8Array(cat(u(0x04034b50, 4), ...common, name)), f.data)
    // The central entry adds the version made by, comment length, disk, attributes and where the file starts.
    central.push(new Uint8Array(cat(u(0x02014b50, 4), u(20, 2), ...common, u(0, 2), u(0, 2), u(0, 2), u(0, 4), u(offset, 4), name)))
    offset += 30 + name.length + f.data.length
  }
  const size = central.reduce((n, c) => n + c.length, 0)
  const end = new Uint8Array(cat(u(0x06054b50, 4), u(0, 2), u(0, 2), u(files.length, 2), u(files.length, 2), u(size, 4), u(offset, 4), u(0, 2)))
  return new Blob([...parts, ...central, end] as BlobPart[], { type: 'application/zip' })
}
