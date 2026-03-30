import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const old = await prisma.leaseContract.findUnique({ where: { id } })
    if (!old) return NextResponse.json({ error: 'Sözleşme bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const renewalMonths = Number(body.renewalMonths || old.durationMonths || 12)
    const renewalRate = Number(body.renewalRate ?? old.increaseRate ?? 0)
    const startDate = body.startDate ? new Date(String(body.startDate)) : new Date(old.endDate)
    const endDate = new Date(startDate)
    endDate.setMonth(endDate.getMonth() + Math.max(1, renewalMonths))
    const newRent = Number((Number(old.monthlyRent) * (1 + renewalRate / 100)).toFixed(2))

    const y = new Date().getFullYear()
    const count = await prisma.leaseContract.count({
      where: { createdAt: { gte: new Date(y, 0, 1), lte: new Date(y, 11, 31, 23, 59, 59) } },
    })
    const contractNo = `KIRA-${y}-${String(count + 1).padStart(4, '0')}`

    const created = await prisma.leaseContract.create({
      data: {
        contractNo,
        previousContractId: old.id,
        versionNo: (old.versionNo || 1) + 1,
        propertyId: old.propertyId,
        landlordCariId: old.landlordCariId,
        tenantCariId: old.tenantCariId,
        assignedUserId: old.assignedUserId,
        contractType: old.contractType,
        startDate,
        endDate,
        durationMonths: Math.max(1, renewalMonths),
        autoRenewal: old.autoRenewal,
        notes: old.notes,
        monthlyRent: newRent,
        currency: old.currency,
        hasVat: old.hasVat,
        depositAmount: old.depositAmount,
        paymentDay: old.paymentDay,
        accountId: old.accountId,
        paymentMethod: old.paymentMethod,
        increaseType: old.increaseType,
        increaseRate: renewalRate,
        increaseApplyDate: startDate,
        status: 'ACTIVE',
      },
    })

    await prisma.leaseContract.update({ where: { id }, data: { status: 'TERMINATED', notes: `${old.notes || ''}\n[Arşiv] ${created.contractNo} ile yenilendi.`.trim() } })
    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Lease renewal error:', error)
    return NextResponse.json({ error: 'Yenileme yapılamadı' }, { status: 500 })
  }
}
