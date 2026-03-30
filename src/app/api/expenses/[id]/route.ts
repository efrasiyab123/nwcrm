import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

/** Personel masrafı onayla veya reddet (yetki: Admin veya yönetici). */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const userId = (token?.id ?? token?.sub) as string | undefined
    const role = (token?.role as string) ?? 'User'
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    if (role !== 'Admin') return NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 })

    const { id } = await params
    const body = await req.json()
    const { status } = body as { status?: string }
    if (!status || !['APPROVED', 'REJECTED', 'UNDER_REVIEW'].includes(status)) {
      return NextResponse.json({ error: 'Geçersiz durum. APPROVED, REJECTED veya UNDER_REVIEW olmalı.' }, { status: 400 })
    }

    const expense = await prisma.personnelExpense.findUnique({ where: { id } })
    if (!expense) return NextResponse.json({ error: 'Masraf bulunamadı' }, { status: 404 })

    const updated = await prisma.personnelExpense.update({
      where: { id },
      data: {
        status,
        reviewedAt: new Date(),
        reviewedBy: userId,
      },
      include: {
        category: { select: { id: true, name: true } },
        subcategory: { select: { id: true, name: true } },
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    })
    return NextResponse.json({
      ...updated,
      amount: Number(updated.amount),
      vatRate: updated.vatRate != null ? Number(updated.vatRate) : null,
    })
  } catch (error) {
    console.error('Expense PATCH error:', error)
    return NextResponse.json({ error: 'Güncellenemedi' }, { status: 500 })
  }
}
