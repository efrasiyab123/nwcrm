import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { payEntitlement } from '@/lib/entitlement-payment'
export async function POST(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !isAdmin(actor.role)) return NextResponse.json({error:'Broker yetkisi gerekli'},{status:403})
  const b = await req.json().catch(()=>null)
  if (!b?.periodId || !b.accountId || !Array.isArray(b.items) || !b.items.length || b.items.length>500) return NextResponse.json({error:'Dönem, hesap ve ödeme satırları gerekli'},{status:400})
  const seen = new Set<string>(), ids: string[] = [], errors: {userId:string;message:string}[] = []
  for(const item of b.items) {
    if (!item?.userId || seen.has(item.userId)) { errors.push({userId:item?.userId || '',message:'Geçersiz veya tekrar eden personel'}); continue }
    seen.add(item.userId)
    try { const payment = await payEntitlement({...b,userId:item.userId,amount:item.amount},actor.id); ids.push(payment.id) }
    catch(e) { errors.push({userId:item.userId,message:e instanceof Error?e.message:'Ödeme kaydedilemedi'}) }
  }
  return NextResponse.json({ok:true,created:ids.length,transactionIds:ids,errors})
}
