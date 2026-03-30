'use client'

import { useState } from 'react'
import { Button, Form } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Lease = {
  id: string
  contractNo: string
  property?: { title?: string }
  landlordCari?: { name?: string }
  tenantCari?: { name?: string }
  startDate: string
  endDate: string
}

type Props = {
  leases: Lease[]
  onRefreshLeases?: () => void
  onSuccess: () => void
  onCancel: () => void
}

export default function KiraTakipForm({ leases, onRefreshLeases, onSuccess, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [leaseContractId, setLeaseContractId] = useState('')
  const [manualLeaseId, setManualLeaseId] = useState('')
  const [notes, setNotes] = useState('')

  const selected = leases.find((l) => l.id === leaseContractId)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const finalLeaseId = leaseContractId || manualLeaseId
    if (!finalLeaseId) return toast.error('Kira sözleşmesi seçiniz')
    setSaving(true)
    fetch('/api/kira/takip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leaseContractId: finalLeaseId, notes: notes || null }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Takip kaydı oluşturuldu')
        onSuccess()
      })
      .catch((err) => toast.error(err?.message || 'Kaydedilemedi'))
      .finally(() => setSaving(false))
  }

  return (
    <Form onSubmit={submit}>
      <Form.Group className="mb-2">
        <Form.Label>Kira Sözleşmesi *</Form.Label>
        <Form.Select value={leaseContractId} onChange={(e) => setLeaseContractId(e.target.value)}>
          <option value="">Seçiniz</option>
          {leases.map((l) => (
            <option key={l.id} value={l.id}>
              {l.contractNo} - {l.property?.title || 'Taşınmaz'}
            </option>
          ))}
        </Form.Select>
      </Form.Group>
      {leases.length === 0 && (
        <div className="mb-2">
          <div className="small text-warning mb-1">Listelenecek sözleşme bulunamadı. Önce sözleşme oluşturup yenileyin.</div>
          <Form.Control placeholder="Sözleşme ID (manuel)" value={manualLeaseId} onChange={(e) => setManualLeaseId(e.target.value)} />
          {onRefreshLeases ? <Button type="button" className="mt-2" size="sm" variant="outline-secondary" onClick={onRefreshLeases}>Sözleşmeleri Yenile</Button> : null}
        </div>
      )}

      {selected && (
        <div className="small text-muted mb-2">
          <div><strong>Taşınmaz:</strong> {selected.property?.title || '—'}</div>
          <div><strong>Kiralayan:</strong> {selected.landlordCari?.name || '—'}</div>
          <div><strong>Kiracı:</strong> {selected.tenantCari?.name || '—'}</div>
          <div><strong>Dönem:</strong> {new Date(selected.startDate).toLocaleDateString('tr-TR')} - {new Date(selected.endDate).toLocaleDateString('tr-TR')}</div>
        </div>
      )}

      <Form.Group className="mb-3">
        <Form.Label>Not</Form.Label>
        <Form.Control as="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Form.Group>

      <div className="d-flex justify-content-end gap-2">
        <Button type="button" variant="outline-secondary" onClick={onCancel}>İptal</Button>
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </div>
    </Form>
  )
}
