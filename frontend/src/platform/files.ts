import { Capacitor, registerPlugin } from '@capacitor/core'

const nativeFileExport = registerPlugin<{
  save(options: { filename: string; text: string; mimeType: string }): Promise<{ saved: boolean }>
}>('NetaFileExport')

export type SaveOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed'

export async function saveTextFile(filename: string, text: string, mime: string): Promise<SaveOutcome> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { saved } = await nativeFileExport.save({ filename, text, mimeType: mime.split(';', 1)[0] })
      return saved ? 'downloaded' : 'cancelled'
    } catch {
      return 'failed'
    }
  }

  const file = typeof File === 'function' ? new File([text], filename, { type: mime }) : null

  // Only a touch device is sent to the share sheet: on a desktop a download is
  // what is wanted, and some desktop browsers expose `share` without meaning it.
  const touch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0
  if (file && touch && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return 'shared'
    } catch (error) {
      // Dismissing the sheet is a choice, not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }

  try {
    const url = URL.createObjectURL(new Blob([text], { type: mime }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    // Revoked later, not at once: some browsers start the download after the
    // click handler returns and find the URL already gone.
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
    return 'downloaded'
  } catch {
    return 'failed'
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Reads a user-chosen file as text, rejecting anything too large to be a backup. */
export async function readTextFile(file: File, maxBytes = 64 * 1024 * 1024): Promise<string> {
  if (file.size > maxBytes) throw new Error('Dosya çok büyük.')
  return file.text()
}
