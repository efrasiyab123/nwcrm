export type UploadedFile = { name: string; url: string; originalName?: string }

export function uploadFilesWithProgress(
  files: File[],
  onProgress: (percent: number) => void,
): Promise<{ files: UploadedFile[] }> {
  return new Promise((resolve, reject) => {
    if (!files.length) {
      reject(new Error('Dosya seçilmedi'))
      return
    }
    const formData = new FormData()
    files.forEach((f) => formData.append('files', f))

    const xhr = new XMLHttpRequest()
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && e.total > 0) {
        onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)))
      }
    })
    xhr.addEventListener('load', () => {
      let data: { error?: string; files?: UploadedFile[] } = {}
      try {
        data = JSON.parse(xhr.responseText) as typeof data
      } catch {
        reject(new Error('Sunucu yanıtı okunamadı'))
        return
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(data.error || `Yükleme başarısız (${xhr.status})`))
        return
      }
      resolve({ files: data.files ?? [] })
    })
    xhr.addEventListener('error', () => reject(new Error('Ağ hatası — bağlantıyı kontrol edin')))
    xhr.addEventListener('abort', () => reject(new Error('Yükleme iptal edildi')))
    xhr.open('POST', '/api/upload')
    xhr.send(formData)
  })
}
