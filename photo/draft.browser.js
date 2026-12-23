function pasteKeys(device) {
  const platform = device.userAgentData?.platform || device.platform || ''
  if (/iPhone|iPad|iPod|Android/i.test(device.userAgent) || (/Mac/i.test(platform) && device.maxTouchPoints > 1)) {
    return 'touch and hold, then tap Paste'
  }
  return /Mac/i.test(platform) ? '⌘V' : 'Ctrl+V'
}

function pasteHint(device) {
  return 'In X, paste your photo (' + pasteKeys(device) + ') and delete the first line before posting.'
}

async function copyAndOpenX(photo, intent, device = navigator) {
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
  // Keep the photo here, even if a popup blocker requires a second click.
  const draft = new URL(intent)
  const hint = '[Paste photo here (' + pasteKeys(device) + ') · Delete this line]'
  draft.searchParams.set('text', hint + '\n\n' + draft.searchParams.get('text'))
  window.open(draft.href, '_blank', 'noopener,noreferrer')
}
