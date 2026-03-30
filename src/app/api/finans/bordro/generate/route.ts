import { NextRequest, NextResponse } from 'next/server'

/**
 * Bordro taslağı oluşturma (stub).
 * İleride: periodId + userIds ile PayrollSummary ve kalemleri (maaş, prim, avans, masraf) oluşturulacak.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { periodId, userIds, customNames } = body as { periodId?: string; userIds?: string[]; customNames?: string[] }

    if (!periodId) {
      return NextResponse.json({ error: 'periodId gerekli' }, { status: 400 })
    }
    const userIdList = Array.isArray(userIds) ? userIds : []
    const customNameList = Array.isArray(customNames) ? customNames.filter((n) => typeof n === 'string' && n.trim()) : []
    if (userIdList.length === 0 && customNameList.length === 0) {
      return NextResponse.json({ error: 'En az bir personel (userIds) veya serbest isim (customNames) gerekli' }, { status: 400 })
    }

    // TODO: prisma ile PayrollSummary + PayrollDeduction + CommissionItem payrollSummaryId güncellemesi
    // Şimdilik "henüz implemente edilmedi" dönüyor; frontend bilgilendirir.
    return NextResponse.json(
      { error: 'Bordro oluşturma henüz implemente edilmedi. Önce Closing & Prim ve Personel Masraf verilerini kullanarak liste/detay ekranlarından kontrol edebilirsiniz.' },
      { status: 501 }
    )
  } catch (error) {
    console.error('Bordro generate error:', error)
    return NextResponse.json({ error: 'Bordro oluşturulamadı' }, { status: 500 })
  }
}
