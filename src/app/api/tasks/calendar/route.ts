import {NextRequest,NextResponse} from 'next/server'
import {currentAccess,allRecords} from '@/lib/access-control'
import {listTasks} from '@/lib/task-store'
const escape=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;')
const stamp=(s:string)=>new Date(s).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z')
export async function GET(req:NextRequest){
 const actor=await currentAccess(req);if(!actor)return NextResponse.json({error:'Oturum gerekli'},{status:401})
 const tasks=(await listTasks()).filter(t=>t.dueDate&&Number.isFinite(Date.parse(t.dueDate))&&!['DONE','ARCHIVED'].includes(t.status)&&(allRecords(actor.role)||t.createdByUserId===actor.id||t.assigneeUserIds?.includes(actor.id)))
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NWCRM//Tasks//TR','CALSCALE:GREGORIAN',...tasks.flatMap(t=>['BEGIN:VEVENT',`UID:${escape(t.id)}@nwcrm`,`DTSTAMP:${stamp(t.updatedAt)}`,`DTSTART:${stamp(t.dueDate!)}`,`DTEND:${stamp(new Date(Date.parse(t.dueDate!)+3600000).toISOString())}`,`SUMMARY:${escape(t.title)}`,`DESCRIPTION:${escape(t.description||'')}`,`LOCATION:${escape(t.location||'')}`,'END:VEVENT']),'END:VCALENDAR']
 // RFC 5545 folds UTF-8 lines at at most 75 octets without splitting characters.
 const folded=lines.map(line=>{let out='',part='';for(const char of line){if(Buffer.byteLength(part+char)>75){out+=part+'\r\n';part=' '}part+=char}return out+part}).join('\r\n')+'\r\n'
 return new NextResponse(folded,{headers:{'Content-Type':'text/calendar; charset=utf-8','Content-Disposition':'attachment; filename="nwcrm-takvim.ics"','Cache-Control':'no-store'}})
}
