import { randomUUID } from 'node:crypto'
import { prepareAssistantPhoto } from '@/lib/assistant-photo'
import { NextRequest } from 'next/server'
import { currentAccess, permits } from '@/lib/access-control'
import { chatReply } from '@/lib/crm-assistant-conversations'
export const runtime = 'nodejs'
export const maxDuration = 500
export async function POST(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'crm.musteri.goruntule')) return chatReply({ error: 'CRM erişimi gerekli.' }, 403)
  if (Number(req.headers.get('content-length') || 0) > 26 * 1024 * 1024) return chatReply({ error: 'Belge dosyası en fazla 25 MB olabilir.' }, 413)
  const form = await req.formData().catch(() => null),
    file = form?.get('file')
  if (!(file instanceof File) || !file.size || file.size > 25 * 1024 * 1024)
    return chatReply({ error: 'PDF, JPG, PNG veya WebP seçin (en fazla 25 MB / 10 sayfa).' }, 400)
  let content = Buffer.from(await file.arrayBuffer())
  const isPdf = content.subarray(0, 5).toString('ascii') === '%PDF-'
  if (!isPdf) {
    try { content = Buffer.from(await prepareAssistantPhoto(file, 25 * 1024 * 1024)) }
    catch (error) { return chatReply({ error: error instanceof Error ? error.message : 'Belge fotoğrafı açılamadı.' }, 400) }
  }
  const base =
    process.env.CRM_AUDIO_URL ||
    (process.env.CRM_AI_URL ? process.env.CRM_AI_URL.replace(/:11434\/?$/, ':11436').replace(/:11435\/?$/, ':11436') : '')
  if (!base) return chatReply({ error: 'Belge çözümleme servisi yapılandırılmadı.' }, 503)
  const url = `${base.replace(/\/$/, '')}/document/${randomUUID()}`
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': isPdf ? 'application/pdf' : 'image/jpeg' },
      body: new Uint8Array(content),
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(485000)]),
    })
    const data = await response.json()
    if (!response.ok) return chatReply({ error: data.error || 'Belge çözümlenemedi.' }, response.status)
    if (typeof data.text !== 'string' || !data.text.trim()) return chatReply({ error: 'Belgede okunabilir metin bulunamadı.' }, 422)
    return chatReply({ text: data.text.slice(0, 10000), truncated: data.text.length > 10000, duration: data.duration, source: file.name })
  } catch {
    return chatReply({ error: req.signal.aborted ? 'Belge çözümleme iptal edildi.' : 'Belge servisine ulaşılamadı veya süre doldu.' }, 503)
  } finally {
    await fetch(url, { method: 'DELETE', signal: AbortSignal.timeout(3000) }).catch(() => {})
  }
}
