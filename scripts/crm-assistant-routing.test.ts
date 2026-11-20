import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveModelIntent } from '../src/lib/crm-assistant-models'
import { resolveMeetingTime } from '../src/lib/crm-assistant-time'
import { quickIntent } from '../src/lib/crm-assistant-fast'

// These cases describe the on-server (Ollama) route; Claude routing is covered in crm-assistant-provider.test.ts.
process.env.CRM_AI_PROVIDER = 'ollama'
const fake = (answers: unknown[], models: string[]): typeof fetch => async (_url, init) => {
  models.push(JSON.parse(String(init?.body)).model)
  const answer = answers.shift()
  if (answer instanceof Error) throw answer
  return Response.json({ message: { content: typeof answer === 'string' ? answer : JSON.stringify(answer) } })
}
test('successful simple requests use only the fast model', async () => {
  const models: string[] = []
  const result = await resolveModelIntent('http://unused', 'Antalya evlerini ara', [], fake([{ action: 'search_properties', query: 'Antalya' }], models))
  assert.equal(result.action, 'search_properties'); assert.deepEqual(models, ['nwcrm:fast'])
})
test('invalid output or failed fast call gets exactly one larger-model retry', async () => {
  for (const first of ['not JSON', new Error('timeout'), { action: 'plan_task', title: 'Toplantı' }]) {
    const models: string[] = []
    const result = await resolveModelIntent('http://unused', 'yarın saat 17:00 toplantı', [], fake([first, { action: 'plan_task', title: 'Toplantı', date: '2026-09-29', time: '17:00' }], models))
    assert.equal(result.time, '17:00'); assert.deepEqual(models, ['nwcrm:fast', 'nwcrm:30b'])
  }
})
test('echo and clarification get reviewed; a missing fact stays a question if fallback fails', async () => {
  const models: string[] = []
  const intent = await resolveModelIntent('http://unused', 'Ne yapabilirsin?', [], fake([{ action: 'chat', question: 'Ne yapabilirsin?' }, { action: 'chat', question: 'Müşteri arayabilirim.' }], models))
  assert.equal(intent.question, 'Müşteri arayabilirim.'); assert.equal(models.length, 2)
  const missing = await resolveModelIntent('http://unused', 'toplantı', [], fake([{ action: 'clarify', question: 'Hangi gün?' }, new Error('offline')], []))
  assert.equal(missing.action, 'clarify')
  await assert.rejects(resolveModelIntent('http://unused', 'toplantı', [], fake([new Error('offline'), new Error('offline')], [])), /Hiçbir işlem yapılmadı/)
})
test('capability questions answer directly, including the reported wording', () => {
  for (const text of ['sen ne yapabilirsin', 'neler yapabiliyorsun?', 'sen bana ne yapabilirsin kral']) assert.match(quickIntent(text)!.question, /Tapu/)
})
test('meeting hours come from user input, not an invented model value', () => {
  assert.match(resolveMeetingTime('yarın saat 9a Ahmet bey gelecek').question!, /sabah mı/)
  assert.equal(resolveMeetingTime('yarın sabah 9a Ahmet bey gelecek').value, '09:00')
  assert.equal(resolveMeetingTime('yarın saat 09:00 Ahmet bey gelecek').value, '09:00')
  assert.equal(resolveMeetingTime('akşam saat 9').value, '21:00')
  assert.equal(resolveMeetingTime('yarın 17:30 toplantı').value, '17:30')
  assert.equal(resolveMeetingTime('sabah', [{role:'user',content:'yarın saat 9a toplantı'}, {role:'assistant',content:'Sabah mı, akşam mı?'}]).value, '09:00')
  assert.ok(resolveMeetingTime('yarın görüşme').question)
  assert.ok(resolveMeetingTime('saat 25:00').question)
})
