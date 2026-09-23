'use client'
import { useEffect, useId, useState } from 'react'
import { Alert, Button, Form } from 'react-bootstrap'

type Member = { id: string; firstName: string | null; lastName: string | null; email: string; role: string; isActive: boolean }
const nameOf = (m: Member) => [m.firstName, m.lastName].filter(Boolean).join(' ') || m.email
export default function MemberPicker({ value, onChange, multiple = false, label = 'Üye seç', disabled = false }: {
  value: string[]; onChange: (ids: string[]) => void; multiple?: boolean; label?: string; disabled?: boolean
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [members, setMembers] = useState<Member[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    fetch('/api/users', { cache: 'no-store', signal: controller.signal }).then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'Üyeler yüklenemedi')
      setMembers(data); setError('')
    }).catch(e => { if (e.name !== 'AbortError') setError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [open])
  const visible = members.filter(m => (m.isActive || value.includes(m.id)) &&
    `${nameOf(m)} ${m.email}`.toLocaleLowerCase('tr-TR').includes(query.trim().toLocaleLowerCase('tr-TR')))
  const selected = value.map(v => members.find(m => m.id === v)).filter((m): m is Member => !!m)
  return <div className="crm-member-picker">
    <Button type="button" variant="outline-secondary" className="w-100 text-start d-flex justify-content-between gap-2"
      disabled={disabled} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <span>{selected.length ? selected.map(nameOf).join(', ') : value.length ? `${value.length} üye seçili` : label}</span><span aria-hidden="true">⌄</span>
    </Button>
    {open && <div id={id} className="border rounded p-3 mt-2" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }}>
      <Form.Control autoFocus aria-label={`${label} için ara`} placeholder="Ad veya e-posta ile ara…" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="small text-muted my-2">{members.filter(m => m.isActive).length} aktif üye · {value.length} seçili</div>
      {error && <Alert variant="danger" className="small">{error}</Alert>}
      {loading && <p role="status" className="small">Üyeler yükleniyor…</p>}
      <div className="overflow-auto" style={{ maxHeight: 240 }}>
        {visible.map(m => <label key={m.id} className="d-flex align-items-center gap-3 border-bottom py-2" htmlFor={`${id}-${m.id}`}>
          <Form.Check id={`${id}-${m.id}`} type={multiple ? 'checkbox' : 'radio'} name={id} checked={value.includes(m.id)} disabled={disabled || (!m.isActive && !value.includes(m.id))}
            onChange={() => { onChange(multiple ? value.includes(m.id) ? value.filter(v => v !== m.id) : [...value, m.id] : [m.id]); if (!multiple) setOpen(false) }} />
          <span className="flex-grow-1"><strong className="d-block">{nameOf(m)}</strong><small className="text-muted">{m.email}{!m.isActive && ' · Pasif'}</small></span>
        </label>)}
        {!loading && !error && !visible.length && <p className="small my-3">Aramanıza uygun üye bulunamadı.</p>}
      </div>
      <div className="d-flex justify-content-between mt-3">
        <Button type="button" variant="link" size="sm" disabled={disabled || !value.length} onClick={() => onChange([])}>Seçimi temizle</Button>
        <Button type="button" size="sm" onClick={() => setOpen(false)}>Tamam</Button>
      </div>
    </div>}
  </div>
}
