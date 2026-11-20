'use client'

import { useState } from 'react'
import { Button, Modal, Form, Alert } from 'react-bootstrap'
import DuplicatePhoneHint from '@/components/crm/DuplicatePhoneHint'

type Owner = { id: string; adSoyad: string; telefon: string; email: string }
export default function QuickPropertyOwner({ name, phone, onSelect }: { name: string; phone: string; onSelect: (owner: Owner) => void }) {
  const [show, setShow] = useState(false)
  const [draft, setDraft] = useState({ adSoyad: '', telefon: '', email: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [matches, setMatches] = useState<Owner[]>([])
  async function save() {
    if (!draft.adSoyad.trim()) {
      setError('Ad soyad gerekli.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, tip: 'Kisi', roles: ['OWNER'], kaynak: 'İlan mülk sahibi' }),
      })
      const data = await response.json()
      if (!response.ok) {
        if (response.status === 409) {
          const found = await fetch(`/api/customers?q=${encodeURIComponent(draft.telefon.trim())}`)
          if (found.ok) setMatches(await found.json())
        }
        throw new Error(data.error || 'Kayıt oluşturulamadı')
      }
      onSelect(data.customer)
      setShow(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kayıt oluşturulamadı')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Button
        type="button"
        variant="outline-primary"
        onClick={() => {
          setDraft({ adSoyad: name, telefon: phone, email: '' })
          setError('')
          setMatches([])
          setShow(true)
        }}>
        + Yeni Kayıt
      </Button>
      <Modal show={show} onHide={() => !busy && setShow(false)} centered>
        <Modal.Header closeButton={!busy}>
          <Modal.Title>Mülk sahibi ekle</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          {matches.map((owner) => (
            <Button
              key={owner.id}
              type="button"
              variant="outline-primary"
              className="mb-2 w-100"
              onClick={() => {
                onSelect(owner)
                setShow(false)
              }}>
              Mevcut kaydı seç: {owner.adSoyad} · {owner.telefon}
            </Button>
          ))}
          <Form.Group className="mb-3" controlId="quick-owner-name">
            <Form.Label>Ad soyad *</Form.Label>
            <Form.Control autoFocus value={draft.adSoyad} disabled={busy} onChange={(e) => setDraft({ ...draft, adSoyad: e.target.value })} />
          </Form.Group>
          <Form.Group className="mb-3" controlId="quick-owner-phone">
            <Form.Label>Telefon (isteğe bağlı)</Form.Label>
            <Form.Control type="tel" value={draft.telefon} disabled={busy} onChange={(e) => setDraft({ ...draft, telefon: e.target.value })} />
            <DuplicatePhoneHint
              phone={draft.telefon}
              useLabel="Mal sahibi olarak bu kaydı seç"
              onUseExisting={(c) => {
                onSelect({ id: c.id, adSoyad: c.adSoyad, telefon: c.telefon, email: c.email })
                setShow(false)
              }}
            />
          </Form.Group>
          <Form.Group controlId="quick-owner-email">
            <Form.Label>E-posta (isteğe bağlı)</Form.Label>
            <Form.Control type="email" value={draft.email} disabled={busy} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button type="button" variant="light" disabled={busy} onClick={() => setShow(false)}>
            Vazgeç
          </Button>
          <Button type="button" disabled={busy} onClick={save}>
            {busy ? 'Kaydediliyor…' : 'Kaydet ve seç'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
