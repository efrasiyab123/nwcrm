import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Yaklaşan hatırlatmalar: bitiş 30 gün, vadesi geçmemiş plan, vs. */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const limit = Math.min(Number(searchParams.get('limit')) || 50, 100)
    const inDays = Number(searchParams.get('inDays')) || 60

    const now = new Date()
    const future = new Date(now)
    future.setDate(future.getDate() + inDays)

    const contracts = await prisma.contract.findMany({
      where: { status: { in: ['ACTIVE', 'SIGNED'] }, endDate: { not: null, lte: future } },
      include: { cashCari: { select: { name: true } } },
      orderBy: { endDate: 'asc' },
    })

    const reminders: { type: string; contractId: string; contractNo: string; contractName: string; cariName: string; dueDate: string; message: string; daysLeft?: number }[] = []

    for (const c of contracts) {
      if (!c.endDate) continue
      const end = new Date(c.endDate)
      const daysLeft = Math.ceil((end.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
      if (daysLeft <= 30 && daysLeft >= 0) {
        reminders.push({
          type: 'EXPIRY_30',
          contractId: c.id,
          contractNo: c.contractNo,
          contractName: c.name,
          cariName: c.cashCari.name,
          dueDate: end.toISOString().slice(0, 10),
          message: `Sözleşme ${daysLeft} gün içinde sona erecek`,
          daysLeft,
        })
      } else if (daysLeft < 0) {
        reminders.push({
          type: 'EXPIRED',
          contractId: c.id,
          contractNo: c.contractNo,
          contractName: c.name,
          cariName: c.cashCari.name,
          dueDate: end.toISOString().slice(0, 10),
          message: 'Sözleşme süresi doldu',
          daysLeft,
        })
      }
    }

    const overdueSchedules = await prisma.invoiceSchedule.findMany({
      where: { status: 'PLANNED', plannedDueDate: { lt: now } },
      include: { contract: { include: { cashCari: { select: { name: true } } } } },
      take: 20,
    })
    for (const s of overdueSchedules) {
      reminders.push({
        type: 'FATURA_GECIKME',
        contractId: s.contractId,
        contractNo: s.contract.contractNo,
        contractName: s.contract.name,
        cariName: s.contract.cashCari.name,
        dueDate: s.plannedDueDate.toISOString().slice(0, 10),
        message: `Fatura planı vadesi geçti: ${s.periodDate} - ${Number(s.plannedAmount).toFixed(2)} ${s.currency}`,
      })
    }

    reminders.sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    return NextResponse.json(reminders.slice(0, limit))
  } catch (error) {
    console.error('Reminders error:', error)
    return NextResponse.json({ error: 'Hatırlatmalar alınamadı' }, { status: 500 })
  }
}
