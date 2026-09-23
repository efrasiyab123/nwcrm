import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import {
  fromNet,
  fromBrut,
  tevkifatAmount as calculateTevkifat,
  stopajAmount,
  netAmount as calcNet,
  round2,
} from '@/lib/cash-calc'

/** Hareket listesi (filtreli). */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const accountId = searchParams.get('accountId')
    const type = searchParams.get('transactionType')
    const status = searchParams.get('status')
    const customerId = searchParams.get('customerId')
    const categoryId = searchParams.get('categoryId')
    const documentType = searchParams.get('documentType')
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    const limit = Math.min(Number(searchParams.get('limit')) || 100, 500)

    const where: Record<string, unknown> = {}
    if (accountId) where.accountId = accountId
    if (type) where.transactionType = type
    if (status) where.status = status
    if (customerId) where.customerId = customerId
    if (categoryId) where.categoryId = categoryId
    if (documentType) where.documentType = documentType
    if (from || to) {
      where.transactionDate = {}
      if (from) (where.transactionDate as Record<string, Date>).gte = new Date(from)
      if (to) {
        const toDate = new Date(to)
        toDate.setDate(toDate.getDate() + 1)
        ;(where.transactionDate as Record<string, Date>).lt = toDate
      }
    }

    const list = await prisma.cashTransaction.findMany({
      where,
      orderBy: { transactionDate: 'desc' },
      take: limit,
      include: {
        account: { select: { id: true, name: true, type: true } },
        targetAccount: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        subcategory: { select: { id: true, name: true } },
        customer: { select: { id: true, adSoyad: true, firmaAdi: true } },
        cashCari: { select: { id: true, name: true, type: true } },
      },
    })
    const serialized = list.map((t) => ({
      ...t,
      matrah: t.matrah != null ? Number(t.matrah) : null,
      kdvAmount: t.kdvAmount != null ? Number(t.kdvAmount) : null,
      brutAmount: t.brutAmount != null ? Number(t.brutAmount) : null,
      tevkifatAmount: t.tevkifatAmount != null ? Number(t.tevkifatAmount) : null,
      stopajAmount: t.stopajAmount != null ? Number(t.stopajAmount) : null,
      damgaAmount: t.damgaAmount != null ? Number(t.damgaAmount) : null,
      netAmount: Number(t.netAmount),
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Transactions GET error:', error)
    return NextResponse.json({ error: 'Hareketler alınamadı' }, { status: 500 })
  }
}

/** Yeni işlem (Gelir/Gider/Virman/Devir). Vergi hesaplaması sunucuda. */
export async function POST(req: NextRequest) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const userId = (token?.id ?? token?.sub) as string | undefined
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const body = await req.json()
    const {
      transactionType,
      accountId,
      targetAccountId,
      transactionDate,
      valueDate,
      paymentMethod,
      cariType,
      customerId,
      cashCariId,
      categoryId,
      subcategoryId,
      documentType,
      documentNo,
      documentDate,
      vknTckn,
      description,
      projectRef,
      departmentRef,
      kdvEntryType,
      tutarGirisTipi,
      tutar,
      kdvRate,
      tevkifatVar,
      tevkifatPay,
      tevkifatPayda,
      stopajVar,
      stopajRate,
      damgaAmount,
      status,
    } = body as {
      transactionType?: string
      accountId?: string
      targetAccountId?: string
      transactionDate?: string
      valueDate?: string
      paymentMethod?: string
      cariType?: string
      customerId?: string
      cashCariId?: string
      categoryId?: string
      subcategoryId?: string
      documentType?: string
      documentNo?: string
      documentDate?: string
      vknTckn?: string
      description?: string
      projectRef?: string
      departmentRef?: string
      kdvEntryType?: string
      tutarGirisTipi?: string
      tutar?: number
      kdvRate?: number
      tevkifatVar?: boolean
      tevkifatPay?: number
      tevkifatPayda?: number
      stopajVar?: boolean
      stopajRate?: number
      damgaAmount?: number
      status?: string
    }

    if (!transactionType || !['GELIR', 'GIDER', 'VIRMAN', 'DEVIR'].includes(transactionType)) {
      return NextResponse.json({ error: 'İşlem türü: GELIR, GIDER, VIRMAN veya DEVIR olmalı' }, { status: 400 })
    }
    if (!accountId) return NextResponse.json({ error: 'Hesap seçiniz' }, { status: 400 })
    if (!transactionDate) return NextResponse.json({ error: 'İşlem tarihi zorunlu' }, { status: 400 })

    let matrah: number | null = null
    let kdvAmount: number | null = null
    let brutAmount: number | null = null
    let tevkifatAmount: number | null = null
    let stopajAmountVal: number | null = null
    let damgaAmountVal: number | null = null
    let net: number

    if (transactionType === 'VIRMAN') {
      if (!targetAccountId || targetAccountId === accountId) {
        return NextResponse.json({ error: 'Virman için hedef hesap farklı olmalı' }, { status: 400 })
      }
      const amt = Number(tutar) || 0
      if (amt <= 0) return NextResponse.json({ error: 'Virman tutarı 0\'dan büyük olmalı' }, { status: 400 })
      net = round2(amt)
    } else if (transactionType === 'DEVIR') {
      const amt = Number(tutar) ?? 0
      net = round2(amt)
    } else {
      const t = Number(tutar)
      if (t < 0) return NextResponse.json({ error: 'Tutar geçersiz' }, { status: 400 })
      const rate = Number(kdvRate) || 0
      if (tutarGirisTipi === 'DAHIL' || kdvEntryType === 'DAHIL') {
        const res = fromBrut(t, rate)
        matrah = res.matrah
        kdvAmount = res.kdv
        brutAmount = res.brut
      } else if (kdvEntryType === 'ISTISNA' || rate === 0) {
        matrah = round2(t)
        kdvAmount = 0
        brutAmount = round2(t)
      } else {
        const res = fromNet(t, rate)
        matrah = res.matrah
        kdvAmount = res.kdv
        brutAmount = res.brut
      }
      const tevk = tevkifatVar && kdvAmount != null
        ? calculateTevkifat(kdvAmount, Number(tevkifatPay) || 0, Number(tevkifatPayda) || 10)
        : 0
      const stop = stopajVar && matrah != null
        ? stopajAmount(matrah, Number(stopajRate) || 0)
        : 0
      tevkifatAmount = tevk > 0 ? tevk : null
      stopajAmountVal = stop > 0 ? stop : null
      damgaAmountVal = damgaAmount != null && damgaAmount > 0 ? round2(damgaAmount) : null
      net = calcNet(
        brutAmount ?? 0,
        tevkifatAmount ?? 0,
        stopajAmountVal ?? 0,
        damgaAmountVal ?? 0
      )
    }

    const receiptNo =
      transactionType !== 'VIRMAN'
        ? `${new Date(transactionDate).getFullYear()}${String(new Date(transactionDate).getMonth() + 1).padStart(2, '0')}-${Date.now().toString(36).toUpperCase().slice(-4)}`
        : null

    const tx = await prisma.cashTransaction.create({
      data: {
        receiptNo,
        transactionType,
        accountId,
        targetAccountId: transactionType === 'VIRMAN' ? targetAccountId : null,
        transactionDate: new Date(transactionDate),
        valueDate: valueDate ? new Date(valueDate) : null,
        paymentMethod: paymentMethod ?? 'NAKIT',
        cariType: cariType || null,
        customerId: customerId || null,
        cashCariId: cashCariId || null,
        categoryId: categoryId || null,
        subcategoryId: subcategoryId || null,
        documentType: documentType || null,
        documentNo: documentNo?.trim() || null,
        documentDate: documentDate ? new Date(documentDate) : null,
        vknTckn: vknTckn?.trim() || null,
        description: description?.trim() || null,
        projectRef: projectRef?.trim() || null,
        departmentRef: departmentRef?.trim() || null,
        matrah,
        kdvAmount,
        brutAmount,
        tevkifatAmount,
        stopajAmount: stopajAmountVal,
        damgaAmount: damgaAmountVal,
        netAmount: net,
        kdvEntryType: kdvEntryType || null,
        status: status ?? 'DRAFT',
        createdById: userId,
      },
      include: {
        account: { select: { id: true, name: true, type: true } },
        targetAccount: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        subcategory: { select: { id: true, name: true } },
        customer: { select: { id: true, adSoyad: true, firmaAdi: true } },
        cashCari: { select: { id: true, name: true, type: true } },
      },
    })
    return NextResponse.json(
      {
        ...tx,
        matrah: tx.matrah != null ? Number(tx.matrah) : null,
        kdvAmount: tx.kdvAmount != null ? Number(tx.kdvAmount) : null,
        brutAmount: tx.brutAmount != null ? Number(tx.brutAmount) : null,
        tevkifatAmount: tx.tevkifatAmount != null ? Number(tx.tevkifatAmount) : null,
        stopajAmount: tx.stopajAmount != null ? Number(tx.stopajAmount) : null,
        damgaAmount: tx.damgaAmount != null ? Number(tx.damgaAmount) : null,
        netAmount: Number(tx.netAmount),
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Transactions POST error:', error)
    return NextResponse.json({ error: 'İşlem kaydedilemedi' }, { status: 500 })
  }
}
