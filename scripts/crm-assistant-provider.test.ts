import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveModelIntent } from '../src/lib/crm-assistant-models'
import { planWorkflow } from '../src/lib/crm-assistant-workflow'
import { assistantEndpoint, assistantProvider, claudeConversation } from '../src/lib/crm-assistant-provider'
import { quickIntent } from '../src/lib/crm-assistant-fast'

type Call = { url: string; headers: Record<string, string>; body: Record<string, any> }
const claude = (answers: unknown[], calls: Call[]): typeof fetch => async (url, init) => {
  calls.push({ url: String(url), headers: init?.headers as Record<string, string>, body: JSON.parse(String(init?.body)) })
  const answer = answers.shift()
  if (answer instanceof Error) throw answer
  if (typeof answer === 'number') return Response.json({ type: 'error', error: { type: 'authentication_error' } }, { status: answer })
  if (answer && typeof answer === 'object' && 'stop_reason' in answer) return Response.json(answer)
  return Response.json({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(answer) }] })
}
const empty = { query: '', title: '', date: '', time: '', customerQuery: '', participantName: '', kind: 'meeting', question: '', name: '', phone: '', email: '', note: '', city: '', district: '', category: '', transaction: '', price: '', currency: '', rooms: '', area: '', netArea: '', neighborhood: '', address: '' }
const useClaude = () => { process.env.CRM_AI_PROVIDER = 'claude'; process.env.ANTHROPIC_API_KEY = 'test-key'; delete process.env.CRM_CLAUDE_URL; delete process.env.CRM_CLAUDE_MODEL; delete process.env.CRM_CLAUDE_FALLBACK_MODEL }

test('provider follows configuration and never reports an endpoint without a key', () => {
  delete process.env.CRM_AI_PROVIDER; delete process.env.ANTHROPIC_API_KEY; process.env.CRM_AI_URL = 'http://10.0.0.1:11434'
  assert.equal(assistantProvider(), 'ollama'); assert.equal(assistantEndpoint(), 'http://10.0.0.1:11434')
  process.env.ANTHROPIC_API_KEY = 'test-key'
  assert.equal(assistantProvider(), 'claude'); assert.equal(assistantEndpoint(), 'https://api.anthropic.com')
  process.env.CRM_AI_PROVIDER = 'ollama'
  assert.equal(assistantProvider(), 'ollama') // explicit rollback wins over a present key
  process.env.CRM_AI_PROVIDER = 'claude'; delete process.env.ANTHROPIC_API_KEY
  assert.equal(assistantEndpoint(), '')
})

test('Claude request carries key, schema and a user-first dialogue; fast model only on success', async () => {
  useClaude()
  const calls: Call[] = []
  const history = [{ role: 'assistant', content: 'Önceki yanıt' }, { role: 'user', content: 'Antalya' }, { role: 'system', content: 'Açık kaydın bilgileri' }]
  const result = await resolveModelIntent(assistantEndpoint(), 'evlerini ara', history, claude([{ ...empty, action: 'search_properties', query: 'Antalya' }], calls))
  assert.equal(result.action, 'search_properties'); assert.equal(result.query, 'Antalya'); assert.equal(calls.length, 1)
  const { url, headers, body } = calls[0]
  assert.equal(url, 'https://api.anthropic.com/v1/messages')
  assert.equal(headers['x-api-key'], 'test-key'); assert.equal(headers['anthropic-version'], '2023-06-01')
  assert.equal(body.model, 'claude-haiku-5-5'); assert.ok(body.max_tokens >= 1024)
  assert.deepEqual(body.messages, [{ role: 'user', content: 'Antalya\n\nevlerini ara' }])
  assert.match(body.system, /Anthropic's Claude/); assert.doesNotMatch(body.system, /Qwen|Omit unused/); assert.match(body.system, /Açık kaydın bilgileri/)
  const schema = body.output_config.format.schema
  assert.equal(body.output_config.format.type, 'json_schema'); assert.equal(schema.additionalProperties, false)
  assert.deepEqual([...schema.required].sort(), Object.keys(schema.properties).sort())
  assert.ok(!JSON.stringify(schema).includes('maxLength') && !('anyOf' in schema))
})

test('Claude failures get exactly one stronger-model retry and no write happens on double failure', async () => {
  useClaude()
  for (const first of [401, new Error('timeout'), { stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"action":' }] }, { stop_reason: 'refusal', content: [] }, { ...empty, action: 'plan_task', title: 'Toplantı' }]) {
    const calls: Call[] = []
    const result = await resolveModelIntent(assistantEndpoint(), 'yarın saat 17:00 toplantı', [], claude([first, { ...empty, action: 'plan_task', title: 'Toplantı', date: '2026-09-29', time: '17:00' }], calls))
    assert.equal(result.time, '17:00'); assert.deepEqual(calls.map((c) => c.body.model), ['claude-haiku-5-5', 'claude-sonnet-5-5'])
  }
  await assert.rejects(resolveModelIntent(assistantEndpoint(), 'toplantı', [], claude([500, 500], [])), /Hiçbir işlem yapılmadı/)
  delete process.env.ANTHROPIC_API_KEY
  const calls: Call[] = []
  await assert.rejects(resolveModelIntent('https://api.anthropic.com', 'toplantı', [], claude([], calls)), /Hiçbir işlem yapılmadı/)
  assert.equal(calls.length, 0) // no key: nothing leaves the server
})

test('dialogue conversion merges same-role turns and drops a leading assistant turn', () => {
  const { system, turns } = claudeConversation([{ role: 'system', content: 'A' }, { role: 'assistant', content: 'x' }, { role: 'user', content: 'u1' }, { role: 'user', content: 'u2' }, { role: 'assistant', content: 'a1' }, { role: 'system', content: 'B' }, { role: 'user', content: 'u3' }])
  assert.equal(system, 'A\n\nB')
  assert.deepEqual(turns, [{ role: 'user', content: 'u1\n\nu2' }, { role: 'assistant', content: 'a1' }, { role: 'user', content: 'u3' }])
})

test('workflow planning and the identity answer follow the active provider', async () => {
  useClaude()
  const calls: Call[] = []
  const realFetch = globalThis.fetch
  globalThis.fetch = claude([{ steps: ['Ahmet Yılmaz müşterisini kaydet', 'Yarın 17:00 toplantı planla'] }], calls)
  try {
    const plan = await planWorkflow(assistantEndpoint(), 'Ahmet Yılmaz kaydet ve yarın 17:00 toplantı planla', new AbortController().signal)
    assert.equal(plan.workflow.length, 2); assert.equal(calls[0].body.model, 'claude-haiku-5-5')
  } finally { globalThis.fetch = realFetch }
  assert.match(quickIntent('hangi model')!.question, /Claude/)
  process.env.CRM_AI_PROVIDER = 'ollama'
  assert.match(quickIntent('hangi model')!.question, /Qwen/)
})
