'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Badge, Button, Card, CardBody, CardHeader, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

type Match = {
  customer: { id: string; adSoyad: string; telefon: string; whatsappOptOut: boolean; advisor: string | null }
  talepId: string
  need: string
  score: number
  reasons: string[]
}
type Data = { property: { id: string; title: string; price: number | null; currency: string; district: string | null; city: string | null }; matches: Match[]; total: number; otherOffices: number }

/** Turkish mobile numbers to the international form wa.me expects. */
export function waNumber(phone: string) {
  const digits = phone.replace(/\D/g, '')
  if (digits.startsWith('90') && digits.length === 12) return digits
  if (digits.startsWith('0') && digits.length === 11) return `9${digits}`
  if (digits.length === 10) return `90${digits}`
  return digits
}

const price = (p: Data['property']) =>
  p.price == null ? '' : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: p.currency || 'TRY', maximumFractionDigits: 0 }).format(p.price)

export default function PropertyMatches({ propertyId }: { propertyId: string }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [done, setDone] = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/crm/property-matches?propertyId=${encodeURIComponent(propertyId)}`, { cache: 'no-store' })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Uygun müşteriler yüklenemedi')
      setData(d)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yüklenemedi')
    }
  }, [propertyId])
  useEffect(() => {
    void load()
  }, [load])

  const message = (m: Match) => {
    const p = data!.property
    const where = [p.district, p.city].filter(Boolean).join(', ')
    return `Merhaba ${m.customer.adSoyad.split(' ')[0]}, aradığınız kriterlere uygun bir ilanımız var: ${p.title}${where ? ` (${where})` : ''}${price(p) ? ` · ${price(p)}` : ''}. Detayları paylaşmamı veya yerinde görmeyi ister misiniz?`
  }

  // The note goes to the customer history so the weekly report shows who was told about what.
  async function sendWhatsapp(m: Match) {
    window.open(`https://wa.me/${waNumber(m.customer.telefon)}?text=${encodeURIComponent(message(m))}`, '_blank', 'noopener')
    setBusy(m.customer.id)
    try {
      await fetch(`/api/customers/${m.customer.id}/notlar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `WhatsApp ile ilan iletildi: ${data!.property.title}` }),
      })
      setDone((s) => new Set(s).add(m.customer.id))
    } finally {
      setBusy(null)
    }
  }

  async function remind(m: Match) {
    setBusy(m.customer.id)
    try {
      const due = new Date(Date.now() + 86400000)
      due.setHours(10, 0, 0, 0)
      const r = await fetch(`/api/customers/${m.customer.id}/hatirlatma`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: `${data!.property.title} ilanını göster`, taskType: 'Ev Gosterme', dueDate: due.toISOString() }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Hatırlatma kurulamadı')
      toast.success('Yarın 10:00 için hatırlatma kuruldu')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Hatırlatma kurulamadı')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="border-0 shadow-sm mt-3" id="uygun-musteriler">
      <CardHeader className="bg-transparent d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h5 className="mb-0">
          <IconifyIcon icon="solar:users-group-rounded-linear" className="me-1 text-primary" />
          Bu ilana uygun müşteriler {data && `(${data.total})`}
        </h5>
        {data && data.otherOffices > 0 && (
          <Link href="/panel/crm/ag-talepleri" className="small">
            Diğer ofislerde {data.otherOffices} uygun talep daha var
          </Link>
        )}
      </CardHeader>
      <CardBody className="p-0">
        {error ? (
          <p className="text-danger p-3 mb-0">{error}</p>
        ) : !data ? (
          <p className="p-3 mb-0" role="status">
            Talepler taranıyor…
          </p>
        ) : !data.matches.length ? (
          <p className="text-muted p-3 mb-0">Şu an bu ilana uyan aktif talep yok. Yeni talepler eklendikçe burada görünür.</p>
        ) : (
          <Table responsive hover size="sm" className="align-middle mb-0">
            <thead>
              <tr>
                <th>Müşteri</th>
                <th>Aradığı</th>
                <th style={{ width: 90 }}>Uyum</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.matches.map((m) => (
                <tr key={m.customer.id}>
                  <td>
                    <Link href={`/customers/details?id=${m.customer.id}`} className="fw-medium">
                      {m.customer.adSoyad}
                    </Link>
                    <div className="small text-muted">
                      {m.customer.telefon}
                      {m.customer.advisor && ` · ${m.customer.advisor}`}
                    </div>
                  </td>
                  <td className="small">
                    {m.need}
                    {m.reasons.length > 0 && <div className="text-muted">Uyan: {m.reasons.join(', ')}</div>}
                  </td>
                  <td>
                    <Badge bg={m.score >= 80 ? 'success' : 'info'}>%{Math.round(m.score)}</Badge>
                  </td>
                  <td className="text-end text-nowrap">
                    {m.customer.whatsappOptOut ? (
                      <Badge bg="secondary" className="me-1">
                        WhatsApp istemiyor
                      </Badge>
                    ) : (
                      <Button size="sm" variant={done.has(m.customer.id) ? 'outline-success' : 'success'} disabled={busy === m.customer.id} onClick={() => sendWhatsapp(m)} className="me-1">
                        <IconifyIcon icon="ri:whatsapp-line" className="me-1" />
                        {done.has(m.customer.id) ? 'Gönderildi' : 'WhatsApp'}
                      </Button>
                    )}
                    <Button size="sm" variant="outline-secondary" disabled={busy === m.customer.id} onClick={() => remind(m)} title="Yarın gösterim hatırlatması">
                      <IconifyIcon icon="solar:alarm-linear" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </CardBody>
    </Card>
  )
}
