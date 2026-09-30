import { importCompletedJobs } from '@/lib/closing-job-import'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function ruleAppliesToUser(rule: { whoApplies: string; whoAppliesConfig: unknown }, userId: string, userRole: string): boolean {
  const config = rule.whoAppliesConfig as { roleIds?: string[]; userIds?: string[] } | null
  if (!config) return true
  const roleIds = Array.isArray(config.roleIds) ? config.roleIds : []
  const userIds = Array.isArray(config.userIds) ? config.userIds : []
  if (roleIds.length === 0 && userIds.length === 0) return true
  if (rule.whoApplies === 'PERSON_BASED' && userIds.length > 0) return userIds.includes(userId)
  if (rule.whoApplies === 'ROLE_BASED' && roleIds.length > 0) return roleIds.includes(userRole)
  return true
}

/** Dönem için primleri hesapla: closing kayıtları + kurallar -> commission items + payroll summaries (taslak). */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { periodId } = body as { periodId?: string }
    if (!periodId) return NextResponse.json({ error: 'periodId gerekli' }, { status: 400 })

    return await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(823744)`
        const period = await tx.closingPeriod.findUnique({ where: { id: periodId } })
        if (!period) return NextResponse.json({ error: 'Dönem bulunamadı' }, { status: 404 })

        if (period.status === 'CLOSED') return NextResponse.json({ error: 'Kapalı dönem yeniden hesaplanamaz.' }, { status: 409 })
        if (await tx.hakedisApproval.count({ where: { periodId, status: 'APPROVED' } }))
          return NextResponse.json({ error: 'Onaylı hakedişler varken hesaplama değiştirilemez. Önce onayı geri alın.' }, { status: 409 })
        const periodStart = new Date(Date.UTC(period.year, period.month - 1, 1) - 3 * 3600000)
        const periodEnd = new Date(Date.UTC(period.year, period.month, 1) - 3 * 3600000 - 1)

        await importCompletedJobs(tx, periodId, periodStart, periodEnd)
        const [closingRecords, rules] = await Promise.all([
          tx.closingRecord.findMany({
            where: {
              closingDate: { gte: periodStart, lte: periodEnd },
              persons: { some: {} },
            },
            include: { persons: { include: { user: { select: { id: true, role: true } } } } },
          }),
          tx.commissionRule.findMany({
            where: {
              isActive: true,
              trigger: 'ON_CLOSING',
              OR: [
                { validFrom: null, validTo: null },
                { validFrom: { lte: periodEnd }, validTo: null },
                { validFrom: null, validTo: { gte: periodStart } },
                { validFrom: { lte: periodEnd }, validTo: { gte: periodStart } },
              ],
            },
          }),
        ])

        const createdItemIds: string[] = []
        const userIds = new Set<string>()

        for (const closing of closingRecords) {
          const saleAmount = Number(closing.saleAmount)
          const commissionAmount = Number(closing.commissionAmount)
          const netCommission = closing.netCommissionAmount != null ? Number(closing.netCommissionAmount) : commissionAmount

          if (closing.sourceId?.startsWith('crm:')) {
            closing.persons.forEach((p) => userIds.add(p.userId))
            continue
          }
          for (const rule of rules) {
            if ((rule.validFrom && closing.closingDate < rule.validFrom) || (rule.validTo && closing.closingDate > rule.validTo)) continue
            let matrah = 0
            if (rule.matrah === 'SALE_AMOUNT') matrah = saleAmount
            else if (rule.matrah === 'COMMISSION_AMOUNT') matrah = commissionAmount
            else if (rule.matrah === 'NET_COMMISSION') matrah = netCommission
            else matrah = commissionAmount

            let amount = 0
            if (rule.calculationType === 'PERCENT' && rule.value != null) {
              amount = matrah * (Number(rule.value) / 100)
            } else if (rule.calculationType === 'FIXED' && rule.value != null) {
              amount = Number(rule.value)
            } else if (rule.calculationType === 'TIER' && rule.tierConfig && Array.isArray(rule.tierConfig)) {
              const tiers = rule.tierConfig as { min?: number; max?: number; rate?: number; threshold?: number; amount?: number }[]
              if (tiers.some((t) => t.rate != null)) {
                for (const t of tiers) {
                  const min = t.min ?? 0
                  const max = t.max ?? 1e12
                  if (matrah >= min && matrah < max && t.rate != null) {
                    amount = matrah * (t.rate / 100)
                    break
                  }
                }
              } else {
                for (const t of tiers) {
                  if (t.threshold != null && matrah >= t.threshold && t.amount != null) amount = t.amount
                }
              }
            }

            if (amount <= 0) continue

            for (const cp of closing.persons) {
              if (!ruleAppliesToUser(rule, cp.userId, cp.user?.role ?? '')) continue

              const share = Number(cp.sharePercent) / 100
              const userAmount = Math.round(amount * share * 100) / 100
              if (userAmount <= 0) continue

              userIds.add(cp.userId)
              const existing = await tx.commissionItem.findFirst({
                where: {
                  ruleId: rule.id,
                  closingRecordId: closing.id,
                  userId: cp.userId,
                  periodId,
                },
              })
              if (existing) continue

              const item = await tx.commissionItem.create({
                data: {
                  ruleId: rule.id,
                  closingRecordId: closing.id,
                  userId: cp.userId,
                  periodId,
                  matrahAmount: matrah * share,
                  rateOrFixed: rule.value != null ? Number(rule.value) : null,
                  amount: userAmount,
                  ruleName: rule.name,
                  status: 'DRAFT',
                },
              })
              createdItemIds.push(item.id)
            }
          }
        }

        for (const uid of userIds) {
          const items = await tx.commissionItem.findMany({
            where: { periodId, userId: uid },
          })
          const totalBrut = items.reduce((s, i) => s + Number(i.amount), 0)
          if (totalBrut <= 0) continue

          const previous = await tx.payrollSummary.findUnique({
            where: { periodId_userId: { periodId, userId: uid } },
            include: { deductions: true },
          })
          const deductions = previous?.deductions.reduce((sum, d) => sum + Number(d.amount), 0) || 0
          await tx.payrollSummary.upsert({
            where: {
              periodId_userId: { periodId, userId: uid },
            },
            create: {
              periodId,
              userId: uid,
              totalBrut,
              totalDeductions: 0,
              payableNet: totalBrut,
              paidAmount: 0,
              status: 'DRAFT',
            },
            update: {
              totalBrut,
              totalDeductions: deductions,
              payableNet: Math.max(0, totalBrut - deductions),
            },
          })

          await tx.commissionItem.updateMany({
            where: { periodId, userId: uid },
            data: { payrollSummaryId: null },
          })
          const summary = await tx.payrollSummary.findUnique({
            where: { periodId_userId: { periodId, userId: uid } },
          })
          if (summary) {
            await tx.commissionItem.updateMany({
              where: { periodId, userId: uid },
              data: { payrollSummaryId: summary.id },
            })
          }
        }

        return NextResponse.json({
          periodId,
          closingCount: closingRecords.length,
          ruleCount: rules.length,
          createdItems: createdItemIds.length,
          payrollCount: userIds.size,
        })
      },
      { timeout: 60000 },
    )
  } catch (error) {
    console.error('Closing calculate error:', error)
    return NextResponse.json({ error: 'Prim hesaplanamadı' }, { status: 500 })
  }
}
