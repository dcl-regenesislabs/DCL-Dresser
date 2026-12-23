import { crc32, deflateSync, inflateSync } from 'node:zlib'

// Recompress the filtered scanlines of browser PNGs without changing pixels.
// The worker has already checked the signature and the expected width and height.
export function compressPng(buffer) {
  const png = Buffer.from(buffer)
  const channels = png[25] === 6 ? 4 : png[25] === 2 ? 3 : 0
  if (!channels || png[24] !== 8 || png[28] !== 0 || png.readUInt32BE(8) !== 13) return png
  const size = (1 + channels * png.readUInt32BE(16)) * png.readUInt32BE(20)
  const chunks = []
  let start, end
  for (let at = 33; at + 12 <= png.length;) {
    const next = at + 12 + png.readUInt32BE(at)
    if (next > png.length) return null
    const type = png.toString('latin1', at + 4, at + 8)
    if (type === 'IEND') break
    if (type === 'IDAT') {
      if (end && end !== at) return null
      start ??= at
      end = next
      chunks.push(png.subarray(at + 8, next - 4))
    }
    at = next
  }
  if (!chunks.length) return null
  let raw
  try {
    raw = inflateSync(Buffer.concat(chunks), {maxOutputLength: size})
  } catch {
    return null
  }
  if (raw.length !== size) return null
  const compressed = deflateSync(raw, {level: 9})
  if (compressed.length + 12 >= end - start) return png
  const chunk = Buffer.alloc(compressed.length + 12)
  chunk.writeUInt32BE(compressed.length)
  chunk.write('IDAT', 4)
  compressed.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4)
  return Buffer.concat([png.subarray(0, start), chunk, png.subarray(end)])
}
