'use client'
import { useEffect, useState } from 'react'
export default function AssistantOpportunityBadge() {
 const [count,setCount]=useState(0)
 useEffect(()=>{const controller=new AbortController();let timer:ReturnType<typeof setTimeout>
 const check=async()=>{try{const r=await fetch('/api/crm/assistant/workspace',{signal:controller.signal,cache:'no-store'});if(r.ok){const d=await r.json();const fresh=new Set(d.properties.filter((p:{createdAt:string})=>Date.now()-Date.parse(p.createdAt)<7*86400000).map((p:{id:string})=>p.id));setCount(d.matches.filter((m:{propertyId:string})=>fresh.has(m.propertyId)).length)}}catch{/* Retry silently while CRM remains open. */}if(!controller.signal.aborted)timer=setTimeout(check,300000)}
 timer=setTimeout(check,5000);return()=>{controller.abort();clearTimeout(timer)}},[])
 return count>0?<span className="badge bg-light text-primary" title="Son 7 günde eklenen ilanlarla eşleşmeler">{count} eşleşme</span>:null
}
