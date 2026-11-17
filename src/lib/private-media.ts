import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'

// Private documents (title deeds, ID copies, contracts) are stored encrypted and are only
// served to signed-in staff who may see them. Listing photos keep their own, public rules.

export const PRIVATE_MEDIA_PREFIX = 'doc_'
const MAGIC = Buffer.from('NWE1')

/** `doc_…` keys are private documents; `db_…` keys are ordinary media. */
export function isPrivateMediaKey(mediaKey: string) {
  return mediaKey.startsWith(PRIVATE_MEDIA_PREFIX)
}

let cachedKey: Buffer | null = null
function encryptionKey(): Buffer {
  if (cachedKey) return cachedKey
  // A dedicated key is preferred; the session secret is the fallback so the feature works
  // without extra setup. Changing either value makes already stored documents unreadable.
  const secret = process.env.MEDIA_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('MEDIA_ENCRYPTION_KEY veya NEXTAUTH_SECRET tanımlı değil; özel belge saklanamaz.')
  cachedKey = scryptSync(secret, 'nwcrm-private-documents-v1', 32)
  return cachedKey
}

/** AES-256-GCM; the media key is bound in, so one file's bytes cannot be served under another name. */
export function encryptPrivateMedia(plain: Buffer, mediaKey: string): Buffer {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  cipher.setAAD(Buffer.from(mediaKey))
  const body = Buffer.concat([cipher.update(plain), cipher.final()])
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body])
}

export function decryptPrivateMedia(stored: Buffer | Uint8Array, mediaKey: string): Buffer {
  const data = Buffer.from(stored)
  if (data.length < 32 || !data.subarray(0, 4).equals(MAGIC)) throw new Error('Belge şifreli biçimde değil')
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), data.subarray(4, 16))
  decipher.setAAD(Buffer.from(mediaKey))
  decipher.setAuthTag(data.subarray(16, 32))
  return Buffer.concat([decipher.update(data.subarray(32)), decipher.final()])
}
