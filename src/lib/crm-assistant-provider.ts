import { AssistantInputError } from './crm-assistant-rules'

// One place decides which language model the assistant talks to. Business rules,
// permissions and the confirm-before-write flow live elsewhere and do not change
// with the provider.
export type ModelMessage = { role: string; content: string }
export type ModelTier = 'fast' | 'strong'
type JsonRequest = {
  tier: ModelTier
  endpoint: string
  messages: ModelMessage[]
  schema: object // Ollama "format" schema
  claudeSchema: object // Claude structured-output schema (no length/item limits; code validates those)
  maxTokens: number
  contextTokens: number
  timeout: number
  failure: string
  signal?: AbortSignal
  fetcher?: typeof fetch
}

export function assistantProvider(): 'claude' | 'ollama' {
  const chosen = (process.env.CRM_AI_PROVIDER || '').trim().toLowerCase()
  if (chosen === 'ollama' || chosen === 'claude') return chosen
  return process.env.ANTHROPIC_API_KEY ? 'claude' : 'ollama'
}
// Empty string means "not configured"; routes answer 503 instead of calling out.
export function assistantEndpoint() {
  if (assistantProvider() === 'ollama') return process.env.CRM_AI_URL || ''
  return process.env.ANTHROPIC_API_KEY ? process.env.CRM_CLAUDE_URL || 'https://api.anthropic.com' : ''
}
export function assistantModel(tier: ModelTier) {
  if (assistantProvider() === 'claude')
    return tier === 'fast' ? process.env.CRM_CLAUDE_MODEL || 'claude-haiku-5-5' : process.env.CRM_CLAUDE_FALLBACK_MODEL || 'claude-sonnet-5-5'
  return tier === 'fast' ? process.env.CRM_AI_MODEL || 'nwcrm:fast' : process.env.CRM_AI_FALLBACK_MODEL || 'nwcrm:30b'
}

// Claude takes instructions separately and expects the dialogue to start with the user.
export function claudeConversation(messages: ModelMessage[]) {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content)
  const turns: { role: 'user' | 'assistant'; content: string }[] = []
  for (const m of messages) {
    if (m.role !== 'user' && m.role !== 'assistant') continue
    if (!m.content.trim() || (!turns.length && m.role === 'assistant')) continue
    const last = turns.at(-1)
    if (last?.role === m.role) last.content += '\n\n' + m.content
    else turns.push({ role: m.role, content: m.content })
  }
  return { system: system.join('\n\n'), turns }
}

export async function requestModelJson(request: JsonRequest): Promise<unknown> {
  const fetcher = request.fetcher || fetch
  const signal = request.signal ? AbortSignal.any([request.signal, AbortSignal.timeout(request.timeout)]) : AbortSignal.timeout(request.timeout)
  const base = request.endpoint.replace(/\/$/, '')
  const model = assistantModel(request.tier)
  if (assistantProvider() === 'ollama') {
    const response = await fetcher(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        model,
        stream: false,
        format: request.schema,
        keep_alive: '30m',
        options: { temperature: 0, num_ctx: request.contextTokens, num_predict: request.maxTokens },
        messages: request.messages,
      }),
    })
    if (!response.ok) throw new AssistantInputError(request.failure, 503)
    const body = await response.json()
    return JSON.parse(body.message?.content || '{}')
  }
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) throw new AssistantInputError('Asistan bağlantısı yapılandırılmadı.', 503)
  const { system, turns } = claudeConversation(request.messages)
  const response = await fetcher(`${base}/v1/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    signal,
    body: JSON.stringify({
      model,
      // The Claude schema lists every field, so leave room for the empty ones.
      max_tokens: Math.max(request.maxTokens, 1024),
      system: system + '\n\nReturn every field of the JSON schema. Use an empty string for fields the chosen action does not use.',
      messages: turns,
      output_config: { format: { type: 'json_schema', schema: request.claudeSchema } },
    }),
  })
  if (!response.ok) {
    // Status and error type only: never log the key, the prompt or customer text.
    const detail = await response.json().catch(() => null)
    console.error('[crm-assistant] Claude API', response.status, detail?.error?.type || '')
    throw new AssistantInputError(request.failure, 503)
  }
  const body = await response.json()
  if (body.stop_reason === 'refusal' || body.stop_reason === 'max_tokens') throw new AssistantInputError(request.failure, 503)
  const text = Array.isArray(body.content) ? body.content.find((block: { type?: string }) => block?.type === 'text')?.text : ''
  return JSON.parse(text || '{}')
}
