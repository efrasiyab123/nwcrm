import { AssistantInputError, claudeIntentSchema, modelIntentSchema, parseIntent, type AssistantIntent } from './crm-assistant-rules'
import { assistantSystemPrompt } from './crm-assistant-prompt'
import { assistantModel, assistantProvider, requestModelJson, type ModelTier } from './crm-assistant-provider'

type Message = { role: string; content: string }
export function needsReview(intent: AssistantIntent, message: string) {
  if (intent.action === 'clarify') return true
  if (intent.action === 'chat') {
    const normalize = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/[^\p{L}\p{N}]/gu, '')
    return !intent.question.trim() || normalize(intent.question) === normalize(message)
  }
  if (intent.action === 'plan_task') return !intent.title || !intent.date || !intent.time
  if (intent.action === 'create_property') return !intent.title || !intent.city || !intent.price || !intent.category || !intent.transaction
  return false
}

// Interpret first, then execute exactly once in the route. No write is retried by model routing.
export async function resolveModelIntent(endpoint: string, message: string, history: Message[], fetcher: typeof fetch = fetch, signal?: AbortSignal) {
  const messages = [{ role: 'system', content: assistantSystemPrompt(assistantProvider()) }, { role: 'system', content: `Şimdi İstanbul zamanı: ${new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' })}.` }, ...history, { role: 'user', content: message }]
  const request = async (tier: ModelTier, timeout: number, review: boolean) =>
    parseIntent(await requestModelJson({
      tier, endpoint, timeout, signal, fetcher, schema: modelIntentSchema, claudeSchema: claudeIntentSchema, maxTokens: 600, contextTokens: message.length > 4000 ? 8192 : 4096, failure: 'Asistan modeli yanıt veremedi.',
      messages: review ? [messages[0], { role: 'system', content: 'Review the original request carefully. The small model could not resolve it. Answer directly for casual conversation. For CRM use the correct operation. Ask only genuinely missing facts. Never invent a time, contact detail or record.' }, ...messages.slice(1)] : messages,
    }))
  let first: AssistantIntent | undefined
  try {
    first = await request('fast', 45000, false)
    if (!needsReview(first, message)) return first
  } catch { /* One bounded fallback; no business operation has run yet. */ }
  signal?.throwIfAborted()
  if (assistantModel('strong') !== assistantModel('fast')) {
    try {
      const reviewed = await request('strong', 95000, true)
      if (reviewed.action === 'chat' && needsReview(reviewed, message)) throw new Error('Repeated response')
      return reviewed
    } catch { /* Preserve a useful clarification if the large model is unavailable. */ }
  }
  if (first?.action === 'clarify' && first.question.trim()) return first
  throw new AssistantInputError('İki modelden de güvenilir yanıt alınamadı. Hiçbir işlem yapılmadı; isteğinizi biraz daha açık yazıp tekrar deneyebilirsiniz.', 503)
}
