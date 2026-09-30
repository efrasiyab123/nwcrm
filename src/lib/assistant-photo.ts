import sharp from 'sharp'

export const ASSISTANT_PHOTO_MAX_BYTES = 10 * 1024 * 1024
const MAX_PIXELS = 100_000_000

export class AssistantPhotoError extends Error {}

// Decode the contents: browser MIME labels and filename extensions are not reliable.
export async function prepareAssistantPhoto(file: Pick<File, 'size' | 'arrayBuffer'>, maxBytes = ASSISTANT_PHOTO_MAX_BYTES): Promise<Buffer> {
  if (!file.size) throw new AssistantPhotoError('Seçilen fotoğraf boş. Dosyayı yeniden seçin.')
  if (file.size > maxBytes) throw new AssistantPhotoError(`Fotoğraf en fazla ${maxBytes / 1024 / 1024} MB olabilir.`)
  const bytes = Buffer.from(await file.arrayBuffer())
  try {
    const options = { limitInputPixels: MAX_PIXELS, animated: false, failOn: 'error' as const }
    const metadata = await sharp(bytes, options).metadata()
    if (!metadata.format || !['jpeg', 'png', 'webp', 'heif', 'avif'].includes(metadata.format)) {
      throw new AssistantPhotoError('Dosyanın içeriği desteklenen bir fotoğraf değil. JPG, PNG veya WebP olarak dışa aktarın; yalnızca dosya adını değiştirmek yeterli değil.')
    }
    return await sharp(bytes, options).rotate()
      .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85 }).toBuffer()
  } catch (error) {
    if (error instanceof AssistantPhotoError) throw error
    const detail = error instanceof Error ? error.message : ''
    if (/pixel limit/i.test(detail)) throw new AssistantPhotoError('Fotoğraf 100 megapiksel sınırını aşıyor. Çözünürlüğünü küçültüp yeniden yükleyin.')
    if (/heif|heic|unsupported compression/i.test(detail)) throw new AssistantPhotoError('Bu HEIC/HEIF fotoğrafı sunucuda açılamadı. Fotoğrafı JPG olarak dışa aktarıp yeniden yükleyin.')
    throw new AssistantPhotoError('Fotoğrafın içeriği okunamadı; dosya bozuk, eksik indirilmiş veya desteklenmeyen bir biçimde olabilir. Fotoğrafı açıp JPG olarak yeniden kaydedin.')
  }
}
