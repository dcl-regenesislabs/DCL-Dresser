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

function openDraftTab() {
  const tab = window.open('about:blank', '_blank')
  if (tab) {
    tab.opener = null
    tab.document.title = 'DCL Dresser'
    tab.document.body.textContent = 'Preparing your X draft…'
  }
  return tab
}

function navigateDraft(tab, url) {
  if (!tab || tab.closed) return false
  tab.location.replace(url)
  return true
}

async function copyAndOpenX(photo, pageIntent, device = navigator) {
  const copy = copyPhoto(photo, device)
  const tab = openDraftTab()
  try {
    const [intent] = await Promise.all([pageIntent, copy])
    const draft = new URL(intent)
    const hint = '[Paste here: ' + pasteKeys(device) + ' · Delete line]'
    draft.searchParams.set('text', hint + '\n' + draft.searchParams.get('text'))
    return navigateDraft(tab, draft.href)
  } catch (error) {
    tab?.close()
    throw error
  }
}
