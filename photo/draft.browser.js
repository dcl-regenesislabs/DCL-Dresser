// Add the hint only after the PNG write succeeds. The hint is editable post text.
function pasteHint(device) {
  const platform = device.userAgentData?.platform || device.platform || ''
  const mobile = /iPhone|iPad|iPod|Android/i.test(device.userAgent) ||
    (/Mac/i.test(platform) && device.maxTouchPoints > 1)
  const es = /^es/i.test(device.language)
  const keys = /Mac/i.test(platform) ? '⌘V (Command + V)' : 'Ctrl + V'
  if (mobile) return es ? 'Mantené presionado y elegí Pegar' : 'Touch and hold, then tap Paste'
  return es ? 'Pegá la foto con ' + keys : 'Paste the photo with ' + keys
}

async function copyAndOpenX(photo, intent, device = navigator) {
  const draft = new URL(intent)
  const link = draft.searchParams.get('url')
  // Keep the removable instruction at the end, after the public link.
  const text = [draft.searchParams.get('text'), link].filter(Boolean).join(' ')
  const remove = /^es/i.test(device.language) ? 'Borrá esta línea antes de publicar.' : 'Delete this line before posting.'
  draft.searchParams.delete('url')
  draft.searchParams.set('text', text + '\n\n[' + pasteHint(device) + '. ' + remove + ']')
  const write = device.clipboard.write([new ClipboardItem({ 'image/png': photo })])
  let timer
  try {
    await Promise.race([
      write,
      new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Clipboard timed out')), 3000) })
    ])
  } finally {
    clearTimeout(timer)
  }
  location.assign(draft.href)
}
