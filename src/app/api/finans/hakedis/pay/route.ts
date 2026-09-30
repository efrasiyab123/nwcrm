import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { payEntitlement } from '@/lib/entitlement-payment'
export async function POST(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !isAdmin(actor.role)) return NextResponse.json({error:'Broker yetkisi gerekli'},{status:403})
  try { const b = await req.json(); if(!b.userId || !b.periodId || !b.accountId) throw new Error('Personel, dönem ve hesap gerekli'); const p = await payEntitlement(b,actor.id); return NextResponse.json({ok:true,transactionId:p.id}) }
  catch(e) { return NextResponse.json({error:e instanceof Error ? e.message : 'Ödeme kaydedilemedi'},{status:400}) }
}
