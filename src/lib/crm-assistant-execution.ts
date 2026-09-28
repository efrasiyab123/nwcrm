import { prisma } from './db'
import { AssistantInputError } from './crm-assistant-rules'

export async function beginCommit(id?: string, run?: string) {
  if (!id || !run) return
  const result = await prisma.assistantConversation.updateMany({
    where: { id, status: 'running', startedAt: new Date(run) },
    data: { status: 'committing' },
  })
  if (!result.count) throw new AssistantInputError('İşlem iptal edildi. Yeni bir kayıt oluşturulmadı.', 409)
}
export function watchCancellation(id?: string, run?: string) {
  const controller = new AbortController()
  let checking = false
  const timer =
    id && run
      ? setInterval(async () => {
          if (checking) return
          checking = true
          try {
            const row = await prisma.assistantConversation.findUnique({ where: { id }, select: { status: true, startedAt: true } })
            if (!row || row.status !== 'running' || row.startedAt?.toISOString() !== run) controller.abort()
          } catch {
            controller.abort()
          } finally {
            checking = false
          }
        }, 1000)
      : undefined
  return {
    signal: controller.signal,
    stop: () => {
      if (timer) clearInterval(timer)
    },
  }
}
