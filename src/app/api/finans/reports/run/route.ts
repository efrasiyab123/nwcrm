import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getRateForDate, ensureRatesForRange } from '@/lib/fx'

const REPORT_TYPES = [
  'FIN_KASA_DEFTERI',
  'FIN_BANKA_EKSTRESI',
  'FIN_GELIR_GIDER_OZET',
  'FIN_NAKIT_AKIS',
  'CARI_EKSTRE',
  'CARI_AGING',
  'FATURA_DURUM',
  'FATURA_VADESI_GECEN',
  'KDV_OZET',
  'TEVKIFAT_OZET',
  'BORDRO_OZET',
  'PERSONEL_HAKEDIS_OZET',
  'MASRAF_IADE',
  'PRIM_OZET',
  'KOMISYON_IS_BAZLI',
] as const

type ViewCurrency = 'ORIGINAL' | 'TRY' | 'USD' | 'EUR'
type FxRule = 'TRANSACTION_DATE' | 'VALUE_DATE' | 'PERIOD_AVG'

function tryAmount(t: { netAmount: unknown; currency?: string | null; exchangeRate: unknown; netAmountTry: unknown }): number {
  const amt = Number(t.netAmount)
  const cur = t.currency || 'TRY'
  if (cur === 'TRY') return amt
  const tryVal = t.netAmountTry != null ? Number(t.netAmountTry) : (t.exchangeRate != null ? amt * Number(t.exchangeRate) : amt)
  return tryVal
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const {
      report_type,
      start_date,
      end_date,
      view_currency = 'TRY',
      fx_rule = 'TRANSACTION_DATE',
      fx_source = 'AUTO',
      filters_json,
    } = body as {
      report_type?: string
      start_date?: string
      end_date?: string
      view_currency?: ViewCurrency
      fx_rule?: FxRule
      fx_source?: 'AUTO' | 'TCMB' | 'ECB'
      filters_json?: { account_id?: string; cash_cari_id?: string; user_id?: string; category_id?: string; status?: string }
    }

    if (!report_type || !start_date || !end_date) {
      return NextResponse.json({ error: 'report_type, start_date, end_date zorunlu' }, { status: 400 })
    }
    if (!REPORT_TYPES.includes(report_type as (typeof REPORT_TYPES)[number])) {
      return NextResponse.json({ error: 'Geçersiz report_type' }, { status: 400 })
    }

    const start = new Date(start_date + 'T00:00:00.000Z')
    const end = new Date(end_date + 'T23:59:59.999Z')
    const filters = filters_json || {}
    const viewCur = (view_currency || 'TRY') as ViewCurrency

    let summary_cards: { title: string; value: number; currency: string }[] = []
    let columns: { key: string; label: string; type: string; format?: string }[] = []
    let rows: Record<string, unknown>[] = []
    let drilldown_supported = false
    const fx_meta: { sources_used: string[]; missing_days_filled: number; stale_cache_warning: boolean } = {
      sources_used: [],
      missing_days_filled: 0,
      stale_cache_warning: false,
    }

    const { filled, missing } = await ensureRatesForRange(start, end)
    if (filled > 0) fx_meta.missing_days_filled = filled
    fx_meta.sources_used = fx_source === 'ECB' ? ['ECB', 'MANUAL'] : ['TCMB', 'ECB', 'MANUAL']

    const preferredSource = (fx_source === 'AUTO' ? 'AUTO' : fx_source === 'ECB' ? 'ECB' : 'TCMB') as 'AUTO' | 'TCMB' | 'ECB'
    const usdRates = new Map<string, number>()
    const eurRates = new Map<string, number>()
    let usedStaleFallback = false
    async function getUsd(date: Date): Promise<number | null> {
      const key = date.toISOString().slice(0, 10)
      if (usdRates.has(key)) return usdRates.get(key)!
      const r = await getRateForDate('USD', 'TRY', date, preferredSource)
      if (r) {
        usdRates.set(key, r.rate)
        if (r.usedStaleFallback) usedStaleFallback = true
      }
      return r?.rate ?? null
    }
    async function getEur(date: Date): Promise<number | null> {
      const key = date.toISOString().slice(0, 10)
      if (eurRates.has(key)) return eurRates.get(key)!
      const r = await getRateForDate('EUR', 'TRY', date, preferredSource)
      if (r) {
        eurRates.set(key, r.rate)
        if (r.usedStaleFallback) usedStaleFallback = true
      }
      return r?.rate ?? null
    }

    function toView(t: { netAmount: unknown; currency?: string | null; exchangeRate: unknown; netAmountTry: unknown }, rateDate: Date, usd?: number | null, eur?: number | null) {
      const tryAmt = tryAmount(t)
      if (viewCur === 'ORIGINAL') return { amount: Number(t.netAmount), currency: t.currency || 'TRY' }
      if (viewCur === 'TRY') return { amount: tryAmt, currency: 'TRY' }
      if (viewCur === 'USD' && usd != null && usd > 0) return { amount: tryAmt / usd, currency: 'USD' }
      if (viewCur === 'EUR' && eur != null && eur > 0) return { amount: tryAmt / eur, currency: 'EUR' }
      return { amount: tryAmt, currency: 'TRY' }
    }

    const dateWhere = { transactionDate: { gte: start, lte: end } }
    const accountFilter = filters.account_id ? { accountId: filters.account_id } : {}
    const statusFilter = { status: { in: ['APPROVED', 'POSTED'] as const } }

    switch (report_type) {
      case 'FIN_KASA_DEFTERI':
      case 'FIN_BANKA_EKSTRESI': {
        const where = { ...dateWhere, ...accountFilter, ...statusFilter }
        const list = await prisma.cashTransaction.findMany({
          where,
          orderBy: { transactionDate: 'asc' },
          include: { account: { select: { name: true } }, category: { select: { name: true } } },
        })
        const useValueDate = fx_rule === 'VALUE_DATE'
        let opening = 0
        let totalIn = 0
        let totalOut = 0
        const accountId = filters.account_id
        if (accountId) {
          const acc = await prisma.account.findUnique({ where: { id: accountId } })
          if (acc) opening = Number(acc.openingBalance)
          const before = await prisma.cashTransaction.findMany({
            where: { accountId, status: statusFilter.status, transactionDate: { lt: start } },
            select: { transactionType: true, netAmount: true, targetAccountId: true, accountId: true },
          })
          for (const t of before) {
            const n = Number(t.netAmount)
            if (t.transactionType === 'GELIR' && t.accountId === accountId) opening += n
            if (t.transactionType === 'GIDER' && t.accountId === accountId) opening -= n
            if (t.transactionType === 'VIRMAN') {
              if (t.accountId === accountId) opening -= n
              if (t.targetAccountId === accountId) opening += n
            }
          }
        }
        columns = [
          { key: 'date', label: 'Tarih', type: 'date' },
          { key: 'receiptNo', label: 'Fiş No', type: 'string' },
          { key: 'type', label: 'Tür', type: 'string' },
          { key: 'description', label: 'Açıklama', type: 'string' },
          { key: 'amountIn', label: 'Giriş', type: 'number', format: 'money' },
          { key: 'amountOut', label: 'Çıkış', type: 'number', format: 'money' },
          { key: 'balance', label: 'Bakiye', type: 'number', format: 'money' },
          { key: 'id', label: 'id', type: 'string' },
        ]
        const aid = filters.account_id
        let running = opening
        for (const t of list) {
          const dt = t.transactionDate
          const usd = await getUsd(dt)
          const eur = await getEur(dt)
          const v = toView(t, dt, usd, eur)
          const amt = v.amount
          let isIn = false
          if (t.transactionType === 'GELIR') isIn = true
          else if (t.transactionType === 'GIDER') isIn = false
          else if (t.transactionType === 'VIRMAN') isIn = t.targetAccountId === aid
          else if (t.transactionType === 'DEVIR') isIn = t.accountId === aid
          if (isIn) { running += amt; totalIn += amt } else { running -= amt; totalOut += amt }
          rows.push({
            id: t.id,
            date: dt.toISOString().slice(0, 10),
            receiptNo: t.receiptNo,
            type: t.transactionType,
            description: t.description,
            amountIn: isIn ? amt : null,
            amountOut: !isIn ? amt : null,
            balance: running,
            currency: v.currency,
          })
        }
        summary_cards = [
          { title: 'Açılış bakiyesi', value: opening, currency: viewCur === 'TRY' ? 'TRY' : viewCur },
          { title: 'Toplam giriş', value: totalIn, currency: viewCur === 'TRY' ? 'TRY' : viewCur },
          { title: 'Toplam çıkış', value: totalOut, currency: viewCur === 'TRY' ? 'TRY' : viewCur },
          { title: 'Kapanış bakiyesi', value: running, currency: viewCur === 'TRY' ? 'TRY' : viewCur },
        ]
        drilldown_supported = true
        break
      }

      case 'FIN_GELIR_GIDER_OZET': {
        const where = { ...dateWhere, ...accountFilter, ...statusFilter, transactionType: { in: ['GELIR', 'GIDER'] } }
        const list = await prisma.cashTransaction.findMany({
          where,
          include: { category: { select: { name: true } } },
        })
        const useValueDateGg = fx_rule === 'VALUE_DATE'
        const byCat: Record<string, { gelir: number; gider: number }> = {}
        let toplamGelir = 0
        let toplamGider = 0
        for (const t of list) {
          const dt = t.transactionDate
          const rateDate = useValueDateGg && t.valueDate ? t.valueDate : dt
          const usd = await getUsd(rateDate)
          const eur = await getEur(rateDate)
          const v = toView(t, rateDate, usd, eur)
          const amt = v.amount
          const cat = t.category?.name || 'Diğer'
          if (!byCat[cat]) byCat[cat] = { gelir: 0, gider: 0 }
          if (t.transactionType === 'GELIR') { byCat[cat].gelir += amt; toplamGelir += amt }
          else { byCat[cat].gider += amt; toplamGider += amt }
        }
        columns = [
          { key: 'category', label: 'Kategori', type: 'string' },
          { key: 'gelir', label: 'Gelir', type: 'number', format: 'money' },
          { key: 'gider', label: 'Gider', type: 'number', format: 'money' },
          { key: 'net', label: 'Net', type: 'number', format: 'money' },
        ]
        for (const [cat, v] of Object.entries(byCat)) {
          rows.push({ category: cat, gelir: v.gelir, gider: v.gider, net: v.gelir - v.gider })
        }
        summary_cards = [
          { title: 'Toplam Tahsilat', value: toplamGelir, currency: viewCur === 'TRY' ? 'TRY' : viewCur },
          { title: 'Toplam Ödeme', value: toplamGider, currency: viewCur === 'TRY' ? 'TRY' : viewCur },
          { title: 'Net Nakit Akışı', value: toplamGelir - toplamGider, currency: viewCur === 'TRY' ? 'TRY' : viewCur },
        ]
        break
      }

      case 'FIN_NAKIT_AKIS': {
        const where = { ...dateWhere, ...accountFilter, ...statusFilter, transactionType: { in: ['GELIR', 'GIDER'] } }
        const list = await prisma.cashTransaction.findMany({ where })
        const byMonth: Record<string, { gelir: number; gider: number }> = {}
        for (const t of list) {
          const m = t.transactionDate.toISOString().slice(0, 7)
          if (!byMonth[m]) byMonth[m] = { gelir: 0, gider: 0 }
          const amt = tryAmount(t)
          if (t.transactionType === 'GELIR') byMonth[m].gelir += amt
          else byMonth[m].gider += amt
        }
        columns = [
          { key: 'period', label: 'Dönem', type: 'string' },
          { key: 'gelir', label: 'Gelir', type: 'number', format: 'money' },
          { key: 'gider', label: 'Gider', type: 'number', format: 'money' },
          { key: 'net', label: 'Net', type: 'number', format: 'money' },
        ]
        for (const [m, v] of Object.entries(byMonth).sort()) {
          rows.push({ period: m, gelir: v.gelir, gider: v.gider, net: v.gelir - v.gider })
        }
        const totG = rows.reduce((s, r) => s + (r.gelir as number), 0)
        const totO = rows.reduce((s, r) => s + (r.gider as number), 0)
        summary_cards = [
          { title: 'Toplam Tahsilat', value: totG, currency: 'TRY' },
          { title: 'Toplam Ödeme', value: totO, currency: 'TRY' },
          { title: 'Net Nakit Akışı', value: totG - totO, currency: 'TRY' },
        ]
        break
      }

      case 'CARI_EKSTRE': {
        const cariId = filters.cash_cari_id
        if (!cariId) {
          return NextResponse.json({ error: 'Cari ekstre için cash_cari_id (filters_json) zorunlu' }, { status: 400 })
        }
        const ledger = await prisma.cariLedger.findMany({
          where: { cashCariId: cariId, transactionDate: { gte: start, lte: end } },
          orderBy: { transactionDate: 'asc' },
        })
        let bal = 0
        columns = [
          { key: 'date', label: 'Tarih', type: 'date' },
          { key: 'docType', label: 'Belge', type: 'string' },
          { key: 'docNo', label: 'No', type: 'string' },
          { key: 'description', label: 'Açıklama', type: 'string' },
          { key: 'debit', label: 'Borç', type: 'number', format: 'money' },
          { key: 'credit', label: 'Alacak', type: 'number', format: 'money' },
          { key: 'balance', label: 'Bakiye', type: 'number', format: 'money' },
        ]
        for (const r of ledger) {
          const debit = Number(r.debit)
          const credit = Number(r.credit)
          bal += debit - credit
          rows.push({
            date: r.transactionDate.toISOString().slice(0, 10),
            docType: r.docType,
            docNo: r.docNo,
            description: r.description,
            debit,
            credit,
            balance: bal,
          })
        }
        summary_cards = [{ title: 'Dönem sonu bakiye', value: bal, currency: 'TRY' }]
        drilldown_supported = true
        break
      }

      case 'CARI_AGING': {
        const asOf = end
        const invoices = await prisma.invoice.findMany({
          where: {
            status: { notIn: ['PAID', 'CANCELLED', 'REFUNDED'] },
          },
          include: { cashCari: { select: { name: true } } },
        })
        const bucket = (due: Date) => {
          const days = Math.floor((asOf.getTime() - due.getTime()) / (24 * 60 * 60 * 1000))
          if (days > 90) return '90+'
          if (days > 60) return '61-90'
          if (days > 30) return '31-60'
          return '0-30'
        }
        const byCariBucket: Record<string, number> = {}
        for (const i of invoices) {
          const openAmt = Number(i.totalAmount) - Number(i.paidAmount)
          if (openAmt <= 0) continue
          const b = bucket(i.dueDate)
          const key = `${i.cashCari.name}|${b}`
          byCariBucket[key] = (byCariBucket[key] || 0) + openAmt
        }
        columns = [
          { key: 'cari', label: 'Cari', type: 'string' },
          { key: 'bucket', label: 'Vade dilimi', type: 'string' },
          { key: 'amount', label: 'Tutar', type: 'number', format: 'money' },
        ]
        for (const [key, amount] of Object.entries(byCariBucket)) {
          const [cari, b] = key.split('|')
          rows.push({ cari, bucket: b, amount })
        }
        const openTotal = rows.reduce((s, r) => s + (r.amount as number), 0)
        summary_cards = [{ title: 'Açık alacak (vadesi geçen dahil)', value: openTotal, currency: 'TRY' }]
        break
      }

      case 'BORDRO_OZET': {
        const allPeriods = await prisma.closingPeriod.findMany({ orderBy: [{ year: 'asc' }, { month: 'asc' }] })
        const periods = allPeriods.filter((p) => {
          const pStart = new Date(p.year, p.month - 1, 1)
          return pStart >= start && pStart <= end
        })
        const list = await prisma.payrollSummary.findMany({
          where: { periodId: { in: periods.map((p) => p.id) } },
          include: { period: true, user: { select: { firstName: true, lastName: true, email: true } } },
        })
        columns = [
          { key: 'period', label: 'Dönem', type: 'string' },
          { key: 'personel', label: 'Personel', type: 'string' },
          { key: 'totalBrut', label: 'Brüt', type: 'number', format: 'money' },
          { key: 'totalDeductions', label: 'Kesinti', type: 'number', format: 'money' },
          { key: 'payableNet', label: 'Net', type: 'number', format: 'money' },
        ]
        let sumNet = 0
        for (const p of list) {
          const net = Number(p.payableNet)
          sumNet += net
          rows.push({
            id: p.id,
            period: `${p.period.year}-${String(p.period.month).padStart(2, '0')}`,
            personel: [p.user.firstName, p.user.lastName].filter(Boolean).join(' ') || p.user.email,
            totalBrut: Number(p.totalBrut),
            totalDeductions: Number(p.totalDeductions),
            payableNet: net,
          })
        }
        summary_cards = [
          { title: 'Toplam bordro net', value: sumNet, currency: 'TRY' },
          { title: 'Kayıt sayısı', value: list.length, currency: '' },
        ]
        drilldown_supported = true
        break
      }

      case 'PERSONEL_HAKEDIS_OZET': {
        const allPeriodsH = await prisma.closingPeriod.findMany({ orderBy: [{ year: 'asc' }, { month: 'asc' }] })
        const periods = allPeriodsH.filter((p) => {
          const pStart = new Date(p.year, p.month - 1, 1)
          return pStart >= start && pStart <= end
        })
        const periodIds = periods.map((p) => p.id)
        const payrolls = await prisma.payrollSummary.findMany({
          where: { periodId: { in: periodIds } },
          include: { user: { select: { firstName: true, lastName: true, email: true } } },
        })
        const commissionByUser = await prisma.commissionItem.groupBy({
          by: ['userId', 'periodId'],
          where: { periodId: { in: periodIds } },
          _sum: { amount: true },
        })
        const paymentList = await prisma.cashTransaction.findMany({
          where: { hakedisPeriodId: { in: periodIds }, hakedisUserId: { not: null }, status: 'POSTED' },
          select: { hakedisUserId: true, hakedisPeriodId: true, netAmount: true },
        })
        const paidByUserPeriod: Record<string, number> = {}
        for (const p of paymentList) {
          const key = `${p.hakedisUserId!}|${p.hakedisPeriodId!}`
          paidByUserPeriod[key] = (paidByUserPeriod[key] || 0) + Number(p.netAmount)
        }
        columns = [
          { key: 'period', label: 'Dönem', type: 'string' },
          { key: 'personel', label: 'Personel', type: 'string' },
          { key: 'maasNet', label: 'Maaş Net', type: 'number', format: 'money' },
          { key: 'primNet', label: 'Prim', type: 'number', format: 'money' },
          { key: 'odenecekNet', label: 'Ödenecek Net', type: 'number', format: 'money' },
          { key: 'odenen', label: 'Ödenen', type: 'number', format: 'money' },
          { key: 'kalan', label: 'Kalan', type: 'number', format: 'money' },
        ]
        const userIds = new Set<string>([...payrolls.map((p) => p.userId), ...commissionByUser.map((c) => c.userId)])
        for (const uid of userIds) {
          for (const per of periods) {
            const pr = payrolls.find((p) => p.userId === uid && p.periodId === per.id)
            const prim = commissionByUser.find((c) => c.userId === uid && c.periodId === per.id)?._sum?.amount ?? 0
            const maasNet = pr ? Number(pr.payableNet) : 0
            const odenecekNet = maasNet + Number(prim)
            const odenen = paidByUserPeriod[`${uid}|${per.id}`] ?? 0
            const kalan = Math.max(0, odenecekNet - Number(odenen))
            const user = pr?.user || payrolls.find((p) => p.userId === uid)?.user
            const personel = user ? [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email : uid
            rows.push({
              period: `${per.year}-${String(per.month).padStart(2, '0')}`,
              personel,
              maasNet,
              primNet: Number(prim),
              odenecekNet,
              odenen: Number(odenen),
              kalan,
            })
          }
        }
        const totKalan = rows.reduce((s, r) => s + (r.kalan as number), 0)
        summary_cards = [
          { title: 'Ödenecek toplam (dönem)', value: rows.reduce((s, r) => s + (r.odenecekNet as number), 0), currency: 'TRY' },
          { title: 'Ödenen', value: rows.reduce((s, r) => s + (r.odenen as number), 0), currency: 'TRY' },
          { title: 'Kalan borç', value: totKalan, currency: 'TRY' },
        ]
        break
      }

      case 'PRIM_OZET':
      case 'KOMISYON_IS_BAZLI': {
        const allPeriodsP = await prisma.closingPeriod.findMany({ orderBy: [{ year: 'asc' }, { month: 'asc' }] })
        const periodsP = allPeriodsP.filter((p) => {
          const pStart = new Date(p.year, p.month - 1, 1)
          return pStart >= start && pStart <= end
        })
        const periodIds = periodsP.map((p) => p.id)
        const items = await prisma.commissionItem.findMany({
          where: { periodId: { in: periodIds } },
          include: { rule: { select: { name: true } }, user: { select: { firstName: true, lastName: true, email: true } }, closingRecord: { select: { sourceType: true, saleAmount: true } } },
        })
        columns = [
          { key: 'period', label: 'Dönem', type: 'string' },
          { key: 'personel', label: 'Personel', type: 'string' },
          { key: 'kural', label: 'Kural', type: 'string' },
          { key: 'matrah', label: 'Matrah', type: 'number', format: 'money' },
          { key: 'amount', label: 'Prim', type: 'number', format: 'money' },
        ]
        const periodLabels = Object.fromEntries(periodsP.map((p) => [p.id, `${p.year}-${String(p.month).padStart(2, '0')}`]))
        for (const i of items) {
          rows.push({
            id: i.id,
            period: periodLabels[i.periodId] || i.periodId,
            personel: [i.user.firstName, i.user.lastName].filter(Boolean).join(' ') || i.user.email,
            kural: i.ruleName || i.rule.name,
            matrah: Number(i.matrahAmount),
            amount: Number(i.amount),
          })
        }
        const tot = rows.reduce((s, r) => s + (r.amount as number), 0)
        summary_cards = [{ title: 'Toplam prim', value: tot, currency: 'TRY' }]
        drilldown_supported = true
        break
      }

      case 'FATURA_DURUM':
      case 'FATURA_VADESI_GECEN':
      case 'KDV_OZET':
      case 'TEVKIFAT_OZET':
      case 'MASRAF_IADE':
      default: {
        columns = [{ key: 'info', label: 'Bilgi', type: 'string' }]
        rows = [{ info: `${report_type} raporu için veri hazırlanıyor. Filtreler: ${JSON.stringify(filters)}` }]
        summary_cards = [
          { title: 'Toplam Tahsilat', value: 0, currency: 'TRY' },
          { title: 'Toplam Ödeme', value: 0, currency: 'TRY' },
          { title: 'Net Nakit Akışı', value: 0, currency: 'TRY' },
        ]
        break
      }
    }

    if (usedStaleFallback) fx_meta.stale_cache_warning = true

    return NextResponse.json({
      report_type,
      summary_cards,
      columns,
      rows,
      drilldown_supported,
      fx_meta,
    })
  } catch (error) {
    console.error('Reports run error:', error)
    return NextResponse.json({ error: 'Rapor oluşturulamadı' }, { status: 500 })
  }
}
