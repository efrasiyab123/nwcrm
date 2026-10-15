import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import PageTitle from '@/components/PageTitle'
import { prisma } from '@/lib/db'
import { serverAccess } from '@/lib/server-record-scope'
import { listTasks } from '@/lib/task-store'
import RemindersView, { type ReminderItem } from './components/RemindersView'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Hatırlatmalarım' }

// Open tasks assigned to (or created and left unassigned by) the signed-in user.
export default async function MyRemindersPage() {
  const member = await serverAccess()
  if (!member) redirect('/auth/sign-in?redirectTo=/panel/crm/hatirlatmalar')
  const tasks = (await listTasks()).filter(
    (t) =>
      t.status !== 'DONE' &&
      t.status !== 'ARCHIVED' &&
      (t.assigneeUserIds?.includes(member.id) || t.assigneeUserId === member.id || (!t.assigneeUserIds?.length && !t.assigneeUserId && t.createdByUserId === member.id)),
  )
  const customerIds = [...new Set(tasks.map((t) => t.customerId).filter((id): id is string => !!id))]
  const customers = await prisma.customer.findMany({ where: { id: { in: customerIds } }, select: { id: true, adSoyad: true, telefon: true } })
  const byId = new Map(customers.map((c) => [c.id, c]))
  const items: ReminderItem[] = tasks.map((t) => {
    const customer = t.customerId ? byId.get(t.customerId) : undefined
    return {
      id: t.id,
      title: customer ? t.title.replace(`${customer.adSoyad}: `, '') : t.title,
      description: t.description || '',
      taskType: t.taskType,
      dueDate: t.dueDate || null,
      customer: customer ? { id: customer.id, adSoyad: customer.adSoyad, telefon: customer.telefon } : null,
    }
  })
  return (
    <>
      <PageTitle subName="Günlük işler" title="Hatırlatmalarım" />
      <RemindersView items={items} />
    </>
  )
}
