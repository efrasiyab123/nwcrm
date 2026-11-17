export type UploadedFile = { name: string; url: string; originalName?: string }

export function parseUploadResponse(status: number, text: string, responseURL = ''): { files: UploadedFile[] } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    /* Reverse proxies can return HTML, not JSON. */
  }
  const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : null
  if (status === 401 || /\/auth\/sign-in(?:[/?#]|$)/.test(responseURL))
    throw new Error('Oturum sona erdi. Formu kapatmadan başka sekmede yeniden giriş yapın (HTTP 401).')
  if (status === 413) throw new Error('Sunucunun yükleme boyutu sınırı aşıldı (HTTP 413). Nginx yükleme sınırı kontrol edilmeli.')
  if (status === 408 || status === 504) throw new Error(`Sunucu dosyayı işlerken zaman aşımına uğradı (HTTP ${status}).`)
  if (status === 502 || status === 503) throw new Error(`Yükleme servisi yanıt veremiyor (HTTP ${status}). Sunucu kaydı kontrol edilmeli.`)
  if (status < 200 || status >= 300)
    throw new Error(typeof record?.error === 'string' ? `${record.error} (HTTP ${status})` : `Yükleme başarısız (HTTP ${status}).`)
  if (
    !record ||
    !Array.isArray(record.files) ||
    !record.files.length ||
    !record.files.every((f) => f && typeof f.name === 'string' && typeof f.url === 'string')
  ) {
    throw new Error(`Sunucu geçerli dosya kaydı döndürmedi (HTTP ${status}). Sayfayı kapatmadan sunucu kaydını kontrol edin.`)
  }
  return { files: record.files as UploadedFile[] }
}

export async function uploadPhotoSequence(
  files: File[],
  onProgress: (percent: number, index: number) => void,
  onUploaded: (file: UploadedFile) => void,
) {
  for (let index = 0; index < files.length; index++) {
    onProgress(0, index)
    try {
      const result = await uploadFilesWithProgress([files[index]], (percent) => onProgress(percent, index))
      result.files.forEach(onUploaded)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Yükleme başarısız'
      throw new Error(`${index + 1}/${files.length} · ${files[index].name}: ${message} Önceki yüklemeler korundu; kalan dosyalar gönderilmedi.`)
    }
  }
}

/** `privateDocument` stores the files encrypted and limits who may open them (deeds, ID copies, contracts). */
export function uploadFilesWithProgress(
  files: File[],
  onProgress: (percent: number) => void,
  options: { privateDocument?: boolean } = {},
): Promise<{ files: UploadedFile[] }> {
  return new Promise((resolve, reject) => {
    if (!files.length) {
      reject(new Error('Dosya seçilmedi'))
      return
    }
    const formData = new FormData()
    files.forEach((f) => formData.append('files', f))
    if (options.privateDocument) formData.append('private', '1')

    const xhr = new XMLHttpRequest()
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && e.total > 0) {
        onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)))
      }
    })
    xhr.addEventListener('load', () => {
      try {
        resolve(parseUploadResponse(xhr.status, xhr.responseText, xhr.responseURL))
      } catch (error) {
        reject(error)
      }
    })
    xhr.addEventListener('error', () => reject(new Error('Ağ hatası — bağlantıyı kontrol edin')))
    xhr.addEventListener('abort', () => reject(new Error('Yükleme iptal edildi')))
    xhr.addEventListener('timeout', () => reject(new Error('Yükleme 10 dakika içinde tamamlanamadı. Sunucu kaydı kontrol edilmeli.')))
    xhr.open('POST', '/api/upload')
    xhr.timeout = 600000
    xhr.send(formData)
  })
}
