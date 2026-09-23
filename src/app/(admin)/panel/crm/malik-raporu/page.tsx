import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { options } from '@/app/api/auth/[...nextauth]/options'
import { isAdmin } from '@/lib/access-control'
import { notFound } from 'next/navigation'
import PrintReport from '@/components/crm/PrintReport'
export default async function Page({searchParams}:{searchParams:Promise<{propertyId?:string}>}) {
  const {propertyId}=await searchParams
  const session=await getServerSession(options)
  const user=await prisma.user.findFirst({where:{id:session?.user.id||'',isActive:true}})
  if(!user||!propertyId)notFound()
  const property=await prisma.property.findFirst({where:{id:propertyId,...(!isAdmin(user.role)&&user.role!=='Manager'?{portfolioAdvisorId:user.id}:{})},include:{meetingProperties:{include:{meeting:true}},crmDeals:{include:{offers:true}}}})
  if(!property)notFound()
  const feedback=property.meetingProperties
  const counts=feedback.reduce<Record<string,number>>((a,p)=>{a[p.outcome]=(a[p.outcome]||0)+1;return a},{})
  const labels:Record<string,string>={INTERESTED:'İlgilendi',UNDECIDED:'Kararsız',NOT_INTERESTED:'Uygun bulmadı',OFFER:'Teklif aşamasında',PURCHASED:'Satın aldı'}
  return <div className="card p-4"><div className="d-print-none"><PrintReport/><p className="text-muted">Paylaşmadan önce raporu kontrol edin. İç görüşme notları ve alıcı kimlikleri rapora dahil edilmez.</p></div><h2>New World · Portföy faaliyet raporu</h2><h3>{property.title}</h3><p>{[property.city,property.district,property.neighborhood].filter(Boolean).join(' / ')}</p><p>Rapor tarihi: {new Date().toLocaleDateString('tr-TR')}</p><hr/><h4>Görüşme ve geri bildirim</h4><p>{feedback.length} görüşme kaydı · {new Set(feedback.map(f=>f.meeting.customerId)).size} farklı müşteri</p>{Object.entries(counts).map(([key,count])=><p key={key}>{labels[key]||key}: {count}</p>)}<h4>Teklif durumu</h4><p>{property.crmDeals.reduce((n,d)=>n+d.offers.length,0)} teklif / karşı teklif kaydı · {property.crmDeals.filter(d=>!['WON','LOST'].includes(d.stage)).length} açık satış fırsatı</p><h4>Sonraki adımlar</h4>{property.crmDeals.filter(d=>!['WON','LOST'].includes(d.stage)&&d.nextActionAt).map(d=><p key={d.id}>{new Date(d.nextActionAt!).toLocaleDateString('tr-TR')} — takip görüşmesi</p>)}{!feedback.length&&<p>Henüz kaydedilmiş görüşme bulunmuyor.</p>}</div>
}
