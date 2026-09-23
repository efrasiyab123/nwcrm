import { NextRequest,NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { ingestCrmLead } from '@/lib/crm-intake'
export async function POST(req:NextRequest){
 const secret=process.env.CRM_INTAKE_SECRET||'',provided=(req.headers.get('authorization')||'').replace(/^Bearer /,'')
 if(secret.length<32||Buffer.byteLength(secret)!==Buffer.byteLength(provided)||!timingSafeEqual(Buffer.from(secret),Buffer.from(provided)))return NextResponse.json({error:'Yetkisiz'},{status:401})
 try{const b=await req.json();if(!['name','phone','message','externalId'].every(k=>typeof b[k]==='string'&&b[k].length<=4000))throw new Error('Geçersiz başvuru');await ingestCrmLead({...b,source:'Web Sitesi'});return NextResponse.json({success:true})}catch{return NextResponse.json({error:'Başvuru işlenemedi'},{status:400})}
}
