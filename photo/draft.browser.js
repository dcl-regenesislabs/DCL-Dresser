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

async function copyPhoto(photo, device) {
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
}

// Start clipboard access during the click, then wait for the page URL before opening X.
async function copyAndOpenX(photo, pageIntent, device = navigator) {
  const [page, copy] = await Promise.allSettled([pageIntent, copyPhoto(photo, device)])
  if (page.status === 'rejected') throw page.reason
  if (copy.status === 'rejected') throw copy.reason
  const intent = page.value
  const draft = new URL(intent)
  const hint = '[Paste here: ' + pasteKeys(device) + ' · Delete line]'
  draft.searchParams.set('text', hint + '\n' + draft.searchParams.get('text'))
  window.open(draft.href, '_blank', 'noopener,noreferrer')
}
