import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const VALID_STATUSES = ['DRAFT', 'TAPU_BEKLENIYOR', 'TAPU_GERCEKLESTI', 'FATURA_KESILDI', 'KISMI_TAHSIL_EDILDI', 'TAHSIL_EDILDI', 'IPTAL'] as const

/** Durum güncelle (manuel geçiş: TAPU_BEKLENIYOR -> TAPU_GERCEKLESTI vb.). */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const { status } = body as { status?: string }
    if (!status || !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json({ error: 'Geçerli bir status gönderin' }, { status: 400 })
    }

    const sale = await prisma.propertySale.findUnique({ where: { id } })
    if (!sale) return NextResponse.json({ error: 'Taşınmaz satış bulunamadı' }, { status: 404 })

    // İptal dışında fatura kesilmişse FATURA_KESILDI / KISMI / TAHSIL_EDILDI otomatik; manuel sadece öncesi
    if (status === 'IPTAL') {
      if (sale.invoiceId) {
        return NextResponse.json({ error: 'Fatura kesilmiş satış iptal için önce faturayı iptal edin' }, { status: 400 })
      }
      await prisma.propertySale.update({ where: { id }, data: { status: 'IPTAL' } })
      return NextResponse.json({ ok: true, status: 'IPTAL' })
    }

    await prisma.propertySale.update({ where: { id }, data: { status } })
    return NextResponse.json({ ok: true, status })
  } catch (error) {
    console.error('Property sale status update error:', error)
    return NextResponse.json({ error: 'Durum güncellenemedi' }, { status: 500 })
  }
}
