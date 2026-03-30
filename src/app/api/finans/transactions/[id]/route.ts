import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

/** İşlem durumu güncelle (Onay Bekliyor → Onaylı, Onaylı → Muhasebeleşti). */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const userId = (token?.id ?? token?.sub) as string | undefined
    const role = (token?.role as string) ?? 'User'
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const { id } = await params
    const body = await req.json()
    const { status } = body as { status?: string }
    if (!status || !['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'POSTED'].includes(status)) {
      return NextResponse.json({ error: 'Geçersiz durum' }, { status: 400 })
    }

    const tx = await prisma.cashTransaction.findUnique({ where: { id } })
    if (!tx) return NextResponse.json({ error: 'İşlem bulunamadı' }, { status: 404 })

    const data: { status: string; approvedById?: string; postedAt?: Date } = { status }
    if (status === 'APPROVED') data.approvedById = userId
    if (status === 'POSTED') data.postedAt = new Date()

    if (status === 'POSTED' && tx.status !== 'APPROVED') {
      return NextResponse.json({ error: 'Önce onaylanmalı (APPROVED)' }, { status: 400 })
    }
    if (role !== 'Admin' && status === 'POSTED') {
      return NextResponse.json({ error: 'Sadece yetkili muhasebe POSTED yapabilir' }, { status: 403 })
    }

    const updated = await prisma.cashTransaction.update({
      where: { id },
      data,
      include: {
        account: { select: { id: true, name: true, type: true } },
        targetAccount: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        subcategory: { select: { id: true, name: true } },
        customer: { select: { id: true, adSoyad: true, firmaAdi: true } },
      },
    })
    return NextResponse.json({
      ...updated,
      matrah: updated.matrah != null ? Number(updated.matrah) : null,
      kdvAmount: updated.kdvAmount != null ? Number(updated.kdvAmount) : null,
      brutAmount: updated.brutAmount != null ? Number(updated.brutAmount) : null,
      tevkifatAmount: updated.tevkifatAmount != null ? Number(updated.tevkifatAmount) : null,
      stopajAmount: updated.stopajAmount != null ? Number(updated.stopajAmount) : null,
      damgaAmount: updated.damgaAmount != null ? Number(updated.damgaAmount) : null,
      netAmount: Number(updated.netAmount),
    })
  } catch (error) {
    console.error('Transaction PATCH error:', error)
    return NextResponse.json({ error: 'Güncellenemedi' }, { status: 500 })
  }
}
