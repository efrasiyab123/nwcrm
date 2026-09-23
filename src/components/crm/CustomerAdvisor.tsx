'use client'
import { useEffect, useState } from 'react'
import { Alert, Button, Card } from 'react-bootstrap'
import MemberPicker from './MemberPicker'
export default function CustomerAdvisor({ customerId }: { customerId: string }) {
  const [selected, setSelected] = useState<string[]>([])
  const [saved, setSaved] = useState<string | null>(null)
  const [version, setVersion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  async function load() {
    setBusy(true); setError(''); setSuccess(false)
    try {
      const r = await fetch(`/api/customers/${customerId}/advisor`, { cache: 'no-store' }); const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setSelected(d.advisorId ? [d.advisorId] : []); setSaved(d.advisorId); setVersion(d.updatedAt)
    } catch (e) { setError(e instanceof Error ? e.message : 'Yüklenemedi') } finally { setBusy(false) }
  }
  useEffect(() => { void load() }, [customerId])
  async function save() {
    setBusy(true); setError(''); setSuccess(false)
    try {
      const r = await fetch(`/api/customers/${customerId}/advisor`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ advisorId: selected[0] || null, updatedAt: version }) })
      const d = await r.json(); if (!r.ok) throw new Error(d.error)
      setSaved(d.advisorId); setVersion(d.updatedAt); setSuccess(true)
    } catch (e) { setError(e instanceof Error ? e.message : 'Kaydedilemedi') } finally { setBusy(false) }
  }
  return <Card className="my-4"><Card.Body>
    <h4>Sorumlu danışman</h4><p className="text-muted small">Bu müşterinin görüşmelerini ve takibini yürüten ekip üyesi.</p>
    {error && <Alert variant="danger">{error} <Button variant="link" onClick={load} disabled={busy}>Güncel bilgiyi yükle</Button></Alert>}
    <MemberPicker label="Danışman seç" value={selected} onChange={v => { setSelected(v); setSuccess(false) }} disabled={busy || !version} />
    <div className="d-flex align-items-center gap-3 mt-3"><Button disabled={busy || !version || (selected[0] || null) === saved} onClick={save}>{busy ? 'Bekleyin…' : 'Danışmanı kaydet'}</Button>
      {success && <span role="status" className="text-success">Danışman kaydedildi.</span>}</div>
  </Card.Body></Card>
}
