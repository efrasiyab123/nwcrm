import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

async function getCurrentUser(req: NextRequest): Promise<{ id: string; role: string } | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = (token?.id ?? token?.sub) as string | undefined
  const role = (token?.role as string) ?? 'User'
  if (!id) return null
  return { id, role }
}

/** Personel kendi masraflarını listeler (Admin tümünü görebilir). En son gönderilen en üstte. */
export async function GET(req: NextRequest) {
  try {
    const current = await getCurrentUser(req)
    if (!current) {
      return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    }
    const where = current.role === 'Admin' ? {} : { userId: current.id }
    const expenses = await prisma.personnelExpense.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        category: { select: { id: true, name: true } },
        subcategory: { select: { id: true, name: true } },
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    })
    const serialized = expenses.map((e) => ({
      ...e,
      amount: Number(e.amount),
      vatRate: e.vatRate != null ? Number(e.vatRate) : null,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Expenses GET error:', error)
    return NextResponse.json({ error: 'Masraflar alınamadı' }, { status: 500 })
  }
}

/** Yeni masraf girişi. Sadece giriş yapan kullanıcı kendi adına ekler. */
export async function POST(req: NextRequest) {
  try {
    const current = await getCurrentUser(req)
    if (!current) {
      return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    }
    const body = await req.json()
    const {
      expenseDate,
      categoryId,
      subcategoryId,
      amount,
      currency,
      hasVat,
      vatRate,
      hasReceipt,
      documentPath,
      projectRef,
      description,
      paymentType,
    } = body as {
      expenseDate?: string
      categoryId?: string
      subcategoryId?: string
      amount?: number
      currency?: string
      hasVat?: boolean
      vatRate?: number
      hasReceipt?: boolean
      documentPath?: string
      projectRef?: string
      description?: string
      paymentType?: string
    }
    if (!expenseDate || !categoryId || !subcategoryId || amount == null || amount < 0 || !paymentType) {
      return NextResponse.json(
        { error: 'Masraf tarihi, kategori, alt kategori, tutar ve ödeme tipi zorunludur.' },
        { status: 400 }
      )
    }
    const category = await prisma.expenseCategory.findUnique({
      where: { id: categoryId },
      include: { subcategories: { where: { id: subcategoryId }, take: 1 } },
    })
    if (!category || category.subcategories.length === 0) {
      return NextResponse.json({ error: 'Geçersiz kategori veya alt kategori' }, { status: 400 })
    }
    // Diğer kategorisinde açıklama zorunlu
    const isOther = category.name === 'Diğer'
    if (isOther && (!description || !description.trim())) {
      return NextResponse.json({ error: '"Diğer" kategorisinde açıklama zorunludur.' }, { status: 400 })
    }
    const validPaymentTypes = ['OUT_OF_POCKET', 'PERSONAL_CREDIT_CARD', 'COMPANY_CARD', 'ADVANCE']
    if (!validPaymentTypes.includes(paymentType)) {
      return NextResponse.json({ error: 'Geçersiz ödeme tipi' }, { status: 400 })
    }
    const validCurrencies = ['TRY', 'USD', 'EUR']
    const curr = (currency ?? 'TRY').toUpperCase()
    if (!validCurrencies.includes(curr)) {
      return NextResponse.json({ error: 'Para birimi TRY, USD veya EUR olmalıdır' }, { status: 400 })
    }
    const expense = await prisma.personnelExpense.create({
      data: {
        userId: current.id,
        expenseDate: new Date(expenseDate),
        categoryId,
        subcategoryId,
        amount,
        currency: curr,
        hasVat: !!hasVat,
        vatRate: hasVat && vatRate != null ? vatRate : null,
        hasReceipt: !!hasReceipt,
        documentPath: documentPath?.trim() || null,
        projectRef: projectRef?.trim() || null,
        description: description?.trim() || null,
        paymentType,
        status: 'PENDING',
      },
      include: {
        category: { select: { id: true, name: true } },
        subcategory: { select: { id: true, name: true } },
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    })
    return NextResponse.json(
      { ...expense, amount: Number(expense.amount), vatRate: expense.vatRate != null ? Number(expense.vatRate) : null },
      { status: 201 }
    )
  } catch (error) {
    console.error('Expenses POST error:', error)
    return NextResponse.json({ error: 'Masraf kaydedilemedi' }, { status: 500 })
  }
}
