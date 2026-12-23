// These instructions stay on the photo page. Only the World invitation goes to X.
function pasteHint(device) {
  const platform = device.userAgentData?.platform || device.platform || ''
  if (/iPhone|iPad|iPod|Android/i.test(device.userAgent) || (/Mac/i.test(platform) && device.maxTouchPoints > 1)) {
    return 'In X, touch and hold the draft, then tap Paste to attach your photo.'
  }
  const keys = /Mac/i.test(platform) ? '⌘V' : 'Ctrl+V'
  return 'In X, press ' + keys + ' to paste your photo before posting.'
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
  window.open(intent, '_blank', 'noopener,noreferrer')
}
