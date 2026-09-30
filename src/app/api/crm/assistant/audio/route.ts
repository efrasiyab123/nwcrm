import { randomUUID } from 'node:crypto'
import { NextRequest } from 'next/server'
import { currentAccess, permits } from '@/lib/access-control'
import { chatReply } from '@/lib/crm-assistant-conversations'
export const runtime = 'nodejs'
export const maxDuration = 500
export async function POST(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'crm.musteri.goruntule')) return chatReply({ error: 'CRM erişimi gerekli.' }, 403)
  if (Number(req.headers.get('content-length') || 0) > 26 * 1024 * 1024) return chatReply({ error: 'Ses dosyası en fazla 25 MB olabilir.' }, 413)
  const form = await req.formData().catch(() => null),
    file = form?.get('file')
  if (!(file instanceof File) || !file.size || file.size > 25 * 1024 * 1024 || !/\.(mp3|wav|m4a|ogg|webm|mp4|flac|aac)$/i.test(file.name))
    return chatReply({ error: 'MP3, WAV, M4A, OGG, WebM, MP4, FLAC veya AAC dosyası seçin (en fazla 25 MB / 10 dakika).' }, 400)
  const base =
    process.env.CRM_AUDIO_URL ||
    (process.env.CRM_AI_URL ? process.env.CRM_AI_URL.replace(/:11434\/?$/, ':11436').replace(/:11435\/?$/, ':11436') : '')
  if (!base) return chatReply({ error: 'Ses çözümleme servisi yapılandırılmadı.' }, 503)
  const url = `${base.replace(/\/$/, '')}/transcribe/${randomUUID()}`
  try {
    const response = await fetch(url, {
      method: 'POST',
      body: new Uint8Array(await file.arrayBuffer()),
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(485000)]),
    })
    const data = await response.json()
    if (!response.ok) return chatReply({ error: data.error || 'Ses çözümlenemedi.' }, response.status)
    if (typeof data.text !== 'string' || !data.text.trim()) return chatReply({ error: 'Kayıtta anlaşılır konuşma bulunamadı.' }, 422)
    return chatReply({ text: data.text.slice(0, 10000), truncated: data.text.length > 10000, duration: data.duration, source: file.name })
  } catch {
    return chatReply({ error: req.signal.aborted ? 'Ses çözümleme iptal edildi.' : 'Ses servisine ulaşılamadı veya süre doldu.' }, 503)
  } finally {
    await fetch(url, { method: 'DELETE', signal: AbortSignal.timeout(3000) }).catch(() => {})
  }
}
