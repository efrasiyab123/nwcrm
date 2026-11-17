import { Prisma } from '@prisma/client'
/**
 * Who earned a sale's advisor share. Sales recorded with several advisors list each one's
 * amount; older sales have a single advisor who takes the whole share.
 */
function dealSellers(d: { advisorId: string; advisorShare: unknown; sellers?: unknown }): { userId: string; amount: number; percent: number }[] {
  const total = Number(d.advisorShare) || 0
  const listed = (Array.isArray(d.sellers) ? d.sellers : [])
    .map((s) => ({ userId: String((s as { userId?: unknown })?.userId || ''), amount: Number((s as { share?: unknown })?.share) || 0 }))
    .filter((s) => s.userId)
  if (!listed.length) return [{ userId: d.advisorId, amount: total, percent: 100 }]
  const sum = listed.reduce((n, s) => n + s.amount, 0)
  // Without amounts the sale is shared equally.
  return listed.map((s) => ({ ...s, percent: sum > 0 ? Math.round((s.amount / sum) * 10000) / 100 : Math.round(10000 / listed.length) / 100 }))
}

/** Import each completed job once; caller holds the closing calculation lock. */
export async function importCompletedJobs(tx: Prisma.TransactionClient, periodId: string, start: Date, end: Date) {
  const deals = await tx.crmDeal.findMany({
    where: { stage: 'WON', closedAt: { gte: start, lte: end }, currency: 'TRY' },
    include: { property: { select: { title: true } } },
  })
  for (const d of deals) {
    const sourceId = `crm:${d.id}`
    if (await tx.closingRecord.findFirst({ where: { sourceId } })) continue
    const sellers = dealSellers(d)
    const record = await tx.closingRecord.create({
      data: {
        periodId,
        sourceType: 'SALE_DONE',
        sourceId,
        propertyId: d.propertyId,
        saleAmount: d.agreedPrice || 0,
        commissionAmount: d.commissionTotal || 0,
        closingDate: d.closedAt!,
        description: d.property.title,
        persons: { create: sellers.map((s) => ({ userId: s.userId, sharePercent: s.percent })) },
      },
    })
    if (Number(d.advisorShare) > 0) {
      const rule = await tx.commissionRule.upsert({
        where: { id: 'crm-agreed-share' },
        create: {
          id: 'crm-agreed-share',
          name: 'Satışta kararlaştırılan danışman payı',
          isActive: false,
          calculationType: 'FIXED',
          matrah: 'COMMISSION_AMOUNT',
        },
        update: {},
      })
      // One commission line per advisor who shared the sale.
      for (const s of sellers) {
        if (!(s.amount > 0)) continue
        await tx.commissionItem.create({
          data: {
            ruleId: rule.id,
            closingRecordId: record.id,
            userId: s.userId,
            periodId,
            amount: s.amount,
            matrahAmount: d.commissionTotal || 0,
            ruleName: rule.name,
            status: 'DRAFT',
          },
        })
      }
    }
  }
  const valuations = await tx.privateValuationRequest.findMany({
    where: {
      status: { in: ['COMPLETED', 'REPORT_READY', 'DELIVERED'] },
      assignedUserId: { not: null },
      OR: [
        { deliveredAt: { gte: start, lte: end } },
        { deliveredAt: null, reportDate: { gte: start, lte: end } },
        { deliveredAt: null, reportDate: null, updatedAt: { gte: start, lte: end } },
      ],
    },
  })
  for (const v of valuations) {
    const sourceId = `valuation:${v.id}`
    if (await tx.closingRecord.findFirst({ where: { sourceId } })) continue
    await tx.closingRecord.create({
      data: {
        periodId,
        sourceType: 'JOB_DELIVERED',
        sourceId,
        propertyId: v.propertyId,
        commissionAmount: v.serviceFee || 0,
        netCommissionAmount: v.serviceFee || 0,
        saleAmount: 0,
        closingDate: v.deliveredAt || v.reportDate || v.updatedAt,
        description: `Ekspertiz: ${v.propertyLabel || v.reportNo || v.id}`,
        persons: { create: { userId: v.assignedUserId!, sharePercent: 100 } },
      },
    })
  }
}
