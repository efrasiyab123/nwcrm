import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {prisma} from '../src/lib/db'
import type {StoredTask} from '../src/lib/task-store'
import type {Prisma} from '@prisma/client'
async function main(){
 const source=process.argv.find(arg=>arg.startsWith('--file='))?.slice(7)||path.join('.analytics','tasks.json')
 const tasks:StoredTask[]=JSON.parse(await readFile(source,'utf8'))
 if(!Array.isArray(tasks)||tasks.some(t=>!t||typeof t.id!=='string'||typeof t.title!=='string'||typeof t.createdByUserId!=='string'||!['NEW','IN_PROGRESS','DONE','ARCHIVED'].includes(t.status)))throw new Error('Görev dosyası geçersiz; hiçbir kayıt yazılmadı')
 if(new Set(tasks.map(t=>t.id)).size!==tasks.length)throw new Error('Kaynak dosyada tekrarlanan görev kimliği var')
 const existing=await prisma.crmTask.count({where:{id:{in:tasks.map(t=>t.id)}}})
 console.log(`${tasks.length} kaynak görev, ${existing} önceden aktarılmış kayıt.`)
 if(!process.argv.includes('--apply')){console.log('Önizleme tamamlandı. Aktarmak için --apply ekleyin. Kaynak dosya korunur.');return}
 await prisma.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(823741)`
  for(const task of tasks)await tx.crmTask.upsert({where:{id:task.id},create:{id:task.id,data:task as unknown as Prisma.InputJsonValue,customerId:task.customerId||null,propertyId:task.propertyId||null,meetingId:task.meetingId||null,automationKey:task.automationKey||null},update:{}})
 },{timeout:120000})
 console.log('Aktarım tamamlandı; mevcut veritabanı kayıtları ve kaynak dosya değiştirilmedi.')
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Aktarım başarısız');process.exitCode=1}).finally(()=>prisma.$disconnect())
