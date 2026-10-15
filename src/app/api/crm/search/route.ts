import {NextRequest,NextResponse} from 'next/server'
import {currentAccess,allRecords} from '@/lib/access-control'
import { withCustomerOffice } from '@/lib/office-scope'
import {prisma} from '@/lib/db'
export async function GET(req:NextRequest){
 const actor=await currentAccess(req);if(!actor)return NextResponse.json({error:'Oturum gerekli'},{status:401})
 const q=(req.nextUrl.searchParams.get('q')||'').trim().slice(0,100);if(q.length<2)return NextResponse.json([])
 const contains={contains:q,mode:'insensitive' as const}
 const [customers,properties]=await Promise.all([
 prisma.customer.findMany({where:withCustomerOffice(actor,{...(!allRecords(actor.role)?{advisorId:actor.id}:{}),OR:[{adSoyad:contains},{telefon:contains},{email:contains}]}),select:{id:true,adSoyad:true},take:8}),
 prisma.property.findMany({where:{deletedAt:null,AND:[{OR:[{title:contains},{city:contains},{district:contains}]},...(!allRecords(actor.role)?[{OR:[{portfolioAdvisorId:actor.id},{uploadedById:actor.id}]}]:[])]},select:{id:true,title:true},take:8})])
 return NextResponse.json([...customers.map(c=>({label:c.adSoyad,kind:'Müşteri',url:`/customers/details?id=${c.id}`})),...properties.map(p=>({label:p.title,kind:'Mülk',url:`/property/details/${p.id}`}))])
}
