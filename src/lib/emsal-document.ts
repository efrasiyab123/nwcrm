/** Emsal fotoğrafı — caption alanında emsal indeksi saklanır: emsal:0|isteğe bağlı açıklama */

const EMSAL_CAPTION_RE = /^emsal:(\d+)(?:\|(.*))?$/s

export function buildEmsalPhotoCaption(emsalIndex: number, userCaption?: string | null): string {
  const label = userCaption?.trim()
  return label ? `emsal:${emsalIndex}|${label}` : `emsal:${emsalIndex}`
}

export function parseEmsalPhotoCaption(caption: string | null | undefined): {
  emsalIndex: number | null
  userCaption: string
} {
  if (!caption?.trim()) return { emsalIndex: null, userCaption: '' }
  const m = caption.trim().match(EMSAL_CAPTION_RE)
  if (!m) return { emsalIndex: null, userCaption: caption.trim() }
  return { emsalIndex: Number(m[1]), userCaption: (m[2] ?? '').trim() }
}

export function isEmsalPhotoCaption(caption: string | null | undefined): boolean {
  return Boolean(caption?.trim().match(EMSAL_CAPTION_RE))
}
