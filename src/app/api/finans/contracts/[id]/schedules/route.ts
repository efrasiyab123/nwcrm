import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Sözleşmenin faturalama planı listesi */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const list = await prisma.invoiceSchedule.findMany({
      where: { contractId: id },
      orderBy: { plannedIssueDate: 'asc' },
      include: { linkedInvoice: { select: { id: true, number: true, totalAmount: true, paidAmount: true, status: true } } },
    })
    return NextResponse.json(list.map((s) => ({ ...s, plannedAmount: Number(s.plannedAmount), linkedInvoice: s.linkedInvoice ? { ...s.linkedInvoice, totalAmount: Number(s.linkedInvoice.totalAmount), paidAmount: Number(s.linkedInvoice.paidAmount) } : null })))
  } catch (error) {
    console.error('Schedules list error:', error)
    return NextResponse.json({ error: 'Plan listesi alınamadı' }, { status: 500 })
  }
}

/** Faturalama planı üret (aylık/3 aylık/yıllık/tek sefer). Mevcut plan satırlarını silmez, eksikleri ekler. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const contract = await prisma.contract.findUnique({ where: { id } })
    if (!contract) return NextResponse.json({ error: 'Sözleşme bulunamadı' }, { status: 404 })
    if (!contract.invoiceWillBeIssued) return NextResponse.json({ error: 'Bu sözleşmede fatura kesilmeyecek' }, { status: 400 })

    const start = new Date(contract.startDate)
    const end = contract.endDate ? new Date(contract.endDate) : new Date(start.getFullYear(), start.getMonth() + 12, 0)
    const total = contract.totalAmount != null ? Number(contract.totalAmount) : 0
    const period = contract.billingPeriod || 'AYLIK'
    const dueDays = contract.dueDays ?? 30
    const currency = contract.currency || 'TRY'

    const existing = await prisma.invoiceSchedule.findMany({ where: { contractId: id }, select: { periodDate: true } })
    const existingSet = new Set(existing.map((e) => e.periodDate))

    const toCreate: { contractId: string; periodDate: string; plannedIssueDate: Date; plannedDueDate: Date; plannedAmount: number; currency: string }[] = []

    if (period === 'TEK_SEFER' && total > 0) {
      const key = start.toISOString().slice(0, 7)
      if (!existingSet.has(key)) {
        const issue = new Date(start)
        const due = new Date(issue)
        due.setDate(due.getDate() + dueDays)
        toCreate.push({ contractId: id, periodDate: key, plannedIssueDate: issue, plannedDueDate: due, plannedAmount: total, currency })
      }
    } else if (period === 'AYLIK' && total > 0) {
      let d = new Date(start.getFullYear(), start.getMonth(), 1)
      while (d <= end) {
        const key = d.toISOString().slice(0, 7)
        if (!existingSet.has(key)) {
          const issue = new Date(d)
          const due = new Date(d)
          due.setDate(due.getDate() + dueDays)
          toCreate.push({ contractId: id, periodDate: key, plannedIssueDate: issue, plannedDueDate: due, plannedAmount: total, currency })
        }
        d.setMonth(d.getMonth() + 1)
      }
    } else if (period === '3_AYLIK' && total > 0) {
      const amount = total / 4
      let d = new Date(start.getFullYear(), start.getMonth(), 1)
      for (let i = 0; i < 4 && d <= end; i++) {
        const key = d.toISOString().slice(0, 7) + '-Q'
        if (!existingSet.has(key)) {
          const issue = new Date(d)
          const due = new Date(d)
          due.setDate(due.getDate() + dueDays)
          toCreate.push({ contractId: id, periodDate: key, plannedIssueDate: issue, plannedDueDate: due, plannedAmount: amount, currency })
        }
        d.setMonth(d.getMonth() + 3)
      }
    } else if (period === 'YILLIK' && total > 0) {
      const key = start.toISOString().slice(0, 7)
      if (!existingSet.has(key)) {
        const issue = new Date(start)
        const due = new Date(issue)
        due.setDate(due.getDate() + dueDays)
        toCreate.push({ contractId: id, periodDate: key, plannedIssueDate: issue, plannedDueDate: due, plannedAmount: total, currency })
      }
    }

    if (toCreate.length > 0) {
      await prisma.invoiceSchedule.createMany({
        data: toCreate.map((r) => ({ ...r, status: 'PLANNED' })),
      })
    }

    const list = await prisma.invoiceSchedule.findMany({
      where: { contractId: id },
      orderBy: { plannedIssueDate: 'asc' },
    })
    return NextResponse.json({ created: toCreate.length, schedules: list.map((s) => ({ ...s, plannedAmount: Number(s.plannedAmount) })) })
  } catch (error) {
    console.error('Schedules generate error:', error)
    return NextResponse.json({ error: 'Plan üretilemedi' }, { status: 500 })
  }
}
