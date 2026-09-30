'use client'
import { useEffect, useState } from 'react'
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap'
import { customerContractParty, type ContractCustomer } from '@/lib/contract-input'

export default function CustomerPicker({onSelect, individual = false}: {onSelect: (party: {name: string; tc: string; address: string}) => void; individual?: boolean}) {
  const [show,setShow]=useState(false),[query,setQuery]=useState(''),[items,setItems]=useState<ContractCustomer[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState('')
  useEffect(()=>{
    if(!show)return
    const controller=new AbortController();setLoading(true);setError('')
    const timer=setTimeout(async()=>{try{const r=await fetch(`/api/customers?q=${encodeURIComponent(query.trim())}`,{signal:controller.signal});if(!r.ok)throw new Error(r.status===403?'Müşteri kayıtlarını görüntüleme yetkiniz yok. Bilgileri elle girebilirsiniz.':'Müşteri listesi alınamadı.');const list=await r.json();if(!controller.signal.aborted)setItems(list)}catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Müşteriler alınamadı.')}finally{if(!controller.signal.aborted)setLoading(false)}},250)
    return()=>{clearTimeout(timer);controller.abort()}
  },[show,query])
  return <><Button size="sm" variant="outline-primary" onClick={()=>setShow(true)}>Müşteriden getir</Button><Modal show={show} onHide={()=>setShow(false)} size="lg"><Modal.Header closeButton><Modal.Title>Kayıtlı müşteriden doldur</Modal.Title></Modal.Header><Modal.Body>
    <Form.Control autoFocus aria-label="Müşteri ara" placeholder="Ad, firma, telefon veya e-posta ile ara…" value={query} onChange={e=>setQuery(e.target.value)}/><p className="text-muted small mt-2">Seçtiğiniz müşterinin bilgileri bu tarafa aktarılır. Eksik alanları elle tamamlayabilirsiniz.</p>
    {error?<Alert variant="danger">{error}</Alert>:loading?<Spinner size="sm" animation="border" role="status"><span className="visually-hidden">Müşteriler yükleniyor</span></Spinner>:items.length?<div style={{maxHeight:360,overflowY:'auto'}}>{items.map(c=><div key={c.id} className="d-flex justify-content-between align-items-center gap-3 border-bottom py-2"><div><strong>{c.firmaAdi||c.adSoyad}</strong>{c.firmaAdi&&<div>{c.adSoyad}</div>}<div className="text-muted small">{c.telefon} {c.email}</div></div><Button size="sm" onClick={()=>{onSelect(customerContractParty(c,individual));setShow(false)}}>Seç</Button></div>)}</div>:<Alert variant="info">Müşteri bulunamadı. Pencereyi kapatıp bilgileri elle girebilirsiniz.</Alert>}
  </Modal.Body><Modal.Footer><Button variant="outline-secondary" onClick={()=>setShow(false)}>Elle doldur / kapat</Button></Modal.Footer></Modal></>
}
