// One immutable object per look. The first eight bytes delimit the URL and portrait.
// Keep images binary to avoid base64 storage overhead.
export function pack(link, portrait, card) {
  const text = Buffer.from(link)
  const header = Buffer.alloc(8)
  header.writeUInt32BE(text.length, 0)
  header.writeUInt32BE(portrait.byteLength, 4)
  return Buffer.concat([header, text, Buffer.from(portrait), Buffer.from(card)])
}

export function unpack(bytes, extension) {
  const start = 8 + bytes.readUInt32BE(0)
  const end = start + bytes.readUInt32BE(4)
  if (start <= 8 || end <= start || end >= bytes.length) throw Error('Invalid outfit data')
  if (extension === '.png') return bytes.subarray(start, end)
  if (extension === '.card.png') return bytes.subarray(end)
  return bytes.toString('utf8', 8, start)
}
