import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, allRecords, permits } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { emptySaleAgreement } from '@/lib/sale-agreement'
export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'finans.sozlesmeler.goruntule') || !permits(actor, 'ilan.goruntule')) return NextResponse.json({error:'Sözleşme ve ilan erişimi gerekli'}, {status:403})
  const p = await prisma.property.findFirst({where:{id:req.nextUrl.searchParams.get('propertyId') || '', deletedAt:null, ...(!allRecords(actor.role) ? {OR:[{portfolioAdvisorId:actor.id},{uploadedById:actor.id}]} : {})}})
  if (!p) return NextResponse.json({error:'İlan bulunamadı'}, {status:404})
  const owner = p.ownerCustomerId ? await prisma.customer.findUnique({where:{id:p.ownerCustomerId},select:{adSoyad:true,tcNo:true}}) : null
  const data = emptySaleAgreement()
  data.kind = 'SALE'; data.title = `${p.title} — Satış sözleşmesi`.slice(0,160)
  data.seller = {name:owner?.adSoyad || p.ownerName || '',tc:owner?.tcNo || ''}
  data.buyers = [{name:'',tc:''}]; data.buyerOneShare = '100'; data.depositCurrency = 'TRY'
  data.property = {description:[p.title,p.address,p.neighborhood,p.district,p.city].filter(Boolean).join(', ').slice(0,1800), value:p.currency === 'TRY' && p.price != null ? String(p.price) : ''}
  return NextResponse.json({data, notice:p.currency !== 'TRY' ? 'İlan döviz cinsinden. Sözleşmedeki TL satış bedelini ayrıca girin.' : 'İlan ve malik bilgileri aktarıldı. Alıcıyı seçip bedel ve şartları kontrol edin.'})
}
