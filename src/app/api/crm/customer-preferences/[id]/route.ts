import {NextRequest,NextResponse} from 'next/server'
import {prisma} from '@/lib/db'
import {currentAccess,allRecords} from '@/lib/access-control'
async function access(req:NextRequest,id:string){const actor=await currentAccess(req);return actor&&await prisma.customer.count({where:{id,...(!allRecords(actor.role)?{advisorId:actor.id}:{})}})?actor:null}
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){const {id}=await params;if(!await access(req,id))return NextResponse.json({error:'Erişim yok'},{status:403});const row=await prisma.crmCustomerPreference.findUnique({where:{customerId:id}});return NextResponse.json(row||{data:{roles:[],channels:{},documents:[]},updatedAt:null})}
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params,actor=await access(req,id);if(!actor)return NextResponse.json({error:'Erişim yok'},{status:403})
 const b=await req.json(),data=b.data
 if(!data||!Array.isArray(data.roles)||data.roles.some((v:unknown)=>!['BUYER','OWNER','TENANT','INVESTOR'].includes(String(v)))||!Array.isArray(data.documents)||data.documents.length>100||!data.channels||typeof data.channels!=='object')return NextResponse.json({error:'Geçersiz bilgiler'},{status:400})
 for(const d of data.documents)if(typeof d.name!=='string'||!d.name.trim()||d.name.length>200||typeof d.version!=='string'||d.version.length>50||typeof d.url!=='string'||d.url.length>2000||(d.url&&!/^(https:\/\/|\/uploads\/|\/api\/)/.test(d.url))||(d.expiresAt&&!Number.isFinite(Date.parse(d.expiresAt))))return NextResponse.json({error:'Belge adı, sürümü, bağlantısı veya tarihi geçersiz'},{status:400})
 for(const [key,value] of Object.entries(data.channels)){const v=value as {allowed?:unknown;source?:unknown;at?:unknown};if(!['phone','email','whatsapp'].includes(key)||typeof v.allowed!=='boolean'||typeof v.source!=='string'||v.source.length>500||(v.allowed&&!v.source.trim()))return NextResponse.json({error:'İzin verilen kanal için izin kaynağını yazın'},{status:400})}
 try{const result=await prisma.$transaction(async tx=>{
   await tx.$executeRaw`SELECT pg_advisory_xact_lock(823746)`
   const previous=await tx.crmCustomerPreference.findUnique({where:{customerId:id}})
   if((previous?.updatedAt.toISOString()||null)!==b.updatedAt)throw new Error('CONFLICT')
   await tx.customer.update({where:{id},data:{roles:[...new Set(data.roles)] as string[],...(data.channels.whatsapp?{whatsappOptOut:!data.channels.whatsapp.allowed}:{})}})
   const row=await tx.crmCustomerPreference.upsert({where:{customerId:id},create:{customerId:id,data},update:{data}})
   await tx.personnelActionLog.create({data:{userId:actor.id,action:'CUSTOMER_PREFERENCES_UPDATED',entityType:'CUSTOMER',entityId:id,payload:{before:previous?.data||null,after:data}}})
   return row
 });return NextResponse.json(result)}catch{return NextResponse.json({error:'Bilgiler değişti. Yenileyip tekrar deneyin.'},{status:409})}
}
