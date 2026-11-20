import { AssistantInputError } from './crm-assistant-rules'
import { requestModelJson } from './crm-assistant-provider'
export async function planWorkflow(endpoint: string, message: string, signal: AbortSignal) {
  const plan = (await requestModelJson({
    tier: 'fast',
    endpoint,
    signal,
    timeout: 90000,
    maxTokens: 800,
    contextTokens: 8192,
    failure: 'İş planı hazırlanamadı.',
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['steps'],
      properties: { steps: { type: 'array', minItems: 1, maxItems: 6, items: { type: 'string', maxLength: 1500 } } },
    },
    claudeSchema: { type: 'object', additionalProperties: false, required: ['steps'], properties: { steps: { type: 'array', items: { type: 'string' } } } },
    messages: [
      {
        role: 'system',
        content:
          'Split the requested CRM work into 1-6 ordered, self-contained Turkish instructions. Preserve all supplied facts, names, phone numbers and times. Do not invent missing facts. Do not claim completion. Each step is one operation: create customer, add request/note, search properties, create property draft, plan meeting, or clarify unsupported work. These are proposed steps only. Never omit an unsupported requested operation; include it as a question.',
      },
      { role: 'user', content: message },
    ],
  })) as { steps?: unknown }
  if (
    !Array.isArray(plan.steps) ||
    !plan.steps.length ||
    plan.steps.length > 6 ||
    !plan.steps.every((s: unknown) => typeof s === 'string' && s.length > 0 && s.length <= 1500)
  )
    throw new AssistantInputError('İş planı okunamadı.')
  return {
    message: 'İsteği aşağıdaki adımlara ayırdım. Her adımı kontrol ederek sırayla çalıştırın; kayıt gereken adımlarda taslak onayı istenir.',
    workflow: plan.steps as string[],
  }
}
