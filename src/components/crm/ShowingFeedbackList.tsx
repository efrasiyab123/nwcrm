'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Button, Card, CardBody, Form, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import ShowingFeedbackFormModal, { SHOWING_FEEDBACK_CHANGED, type ShowingFeedbackRow } from './ShowingFeedbackFormModal'
import { EXCHANGE_TYPES, optionLabel, PAYMENT_METHODS, PURCHASE_TIMELINES } from '@/lib/showing-feedback'

type Props = {
  /** Verilirse yalnızca bu ilanın kayıtları; verilmezse ofisin tüm kayıtları (arama + CSV ile). */
  propertyId?: string
  defaultCurrency?: string | null
}

const money = (n: number | null, c: string) => (n == null ? '—' : `${Math.round(n).toLocaleString('tr-TR')} ${c === 'TRY' ? 'TL' : c}`)
const day = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })

const paymentText = (r: ShowingFeedbackRow) =>
  r.paymentMethods
    .map((m) => optionLabel(PAYMENT_METHODS, m))
    .filter(Boolean)
    .join(', ')

/** Ödeme / vade / takas / zaman özetini tek satırda gösterir. */
function backSummary(r: ShowingFeedbackRow) {
  const parts = [
    paymentText(r),
    r.termMonths ? `${r.termMonths} ay vade` : '',
    r.exchangeType
      ? `Takas: ${optionLabel(EXCHANGE_TYPES, r.exchangeType)}${r.exchangeValue != null ? ` (${money(r.exchangeValue, r.offerCurrency)})` : ''}`
      : '',
    optionLabel(PURCHASE_TIMELINES, r.purchaseTimeline),
  ]
  return parts.filter(Boolean).join(' · ')
}

function toCsv(rows: ShowingFeedbackRow[]) {
  const cell = (v: unknown) =>
    `"${String(v ?? '')
      .replace(/"/g, '""')
      .replace(/\r?\n/g, ' ')}"`
  const head = [
    'Gösterim Tarihi',
    'İlan',
    'İlan Fiyatı',
    'Ad Soyad',
    'Telefon',
    'Teklif',
    'Para Birimi',
    'Ödeme Şekli',
    'Peşinat',
    'Vade (ay)',
    'Aylık Taksit',
    'Satın Alma Zamanı',
    'Takas',
    'Takas Değeri',
    'Takas Detayları',
    'Yorumlar',
    'Eksik Yönler',
    'Notlar',
    'Danışman',
  ]
  const lines = rows.map((r) =>
    [
      day(r.showingDate),
      r.property.title,
      r.property.price ?? '',
      r.visitorName,
      r.visitorPhone,
      r.offerPrice ?? '',
      r.offerCurrency,
      paymentText(r),
      r.downPayment ?? '',
      r.termMonths ?? '',
      r.monthlyInstallment ?? '',
      optionLabel(PURCHASE_TIMELINES, r.purchaseTimeline),
      optionLabel(EXCHANGE_TYPES, r.exchangeType),
      r.exchangeValue ?? '',
      r.exchangeDetails,
      r.comments,
      r.weaknesses,
      r.notes,
      r.advisorName,
    ]
      .map(cell)
      .join(';'),
  )
  // BOM: Excel Türkçe karakterleri doğru açsın.
  return '﻿' + [head.map(cell).join(';'), ...lines].join('\r\n')
}

export default function ShowingFeedbackList({ propertyId, defaultCurrency }: Props) {
  const [items, setItems] = useState<ShowingFeedbackRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [onlyOffers, setOnlyOffers] = useState(false)
  const [editing, setEditing] = useState<ShowingFeedbackRow | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (!propertyId && q.trim()) params.set('q', q.trim())
      if (!propertyId && onlyOffers) params.set('offer', '1')
      const url = propertyId ? `/api/properties/${encodeURIComponent(propertyId)}/showing-feedbacks` : `/api/showing-feedbacks?${params}`
      const res = await fetch(url, { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Liste yüklenemedi')
      setItems((data as { items: ShowingFeedbackRow[] }).items)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Liste yüklenemedi')
    } finally {
      setLoading(false)
    }
  }, [propertyId, q, onlyOffers])

  useEffect(() => {
    const t = setTimeout(load, propertyId ? 0 : 300)
    return () => clearTimeout(t)
  }, [load, propertyId])

  useEffect(() => {
    window.addEventListener(SHOWING_FEEDBACK_CHANGED, load)
    return () => window.removeEventListener(SHOWING_FEEDBACK_CHANGED, load)
  }, [load])

  const remove = async (row: ShowingFeedbackRow) => {
    if (!window.confirm(`${row.visitorName || 'Bu'} değerlendirmesi silinsin mi?`)) return
    const res = await fetch(`/api/showing-feedbacks/${row.id}`, { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return toast.error((data as { error?: string }).error || 'Silinemedi')
    toast.success('Değerlendirme silindi')
    load()
  }

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([toCsv(items)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `gosterim-degerlendirmeleri-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const offers = items.filter((r) => r.offerPrice != null)
  const best = offers.reduce<ShowingFeedbackRow | null>((a, b) => (!a || (b.offerPrice as number) > (a.offerPrice as number) ? b : a), null)

  return (
    <Card className={propertyId ? 'mt-3' : ''} id="gosterim-degerlendirmeleri">
      <CardBody>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h5 className="text-dark fw-medium mb-0">Gösterim Değerlendirmeleri</h5>
            <small className="text-muted">
              {items.length} kayıt{offers.length ? ` · ${offers.length} teklif` : ''}
              {propertyId && best ? ` · en yüksek ${money(best.offerPrice, best.offerCurrency)}` : ''}
            </small>
          </div>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            {!propertyId && (
              <>
                <Form.Control
                  size="sm"
                  style={{ width: 240 }}
                  placeholder="Müşteri, telefon, ilan, yorum ara"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                <Form.Check
                  type="switch"
                  id="only-offers"
                  label="Yalnızca teklifler"
                  checked={onlyOffers}
                  onChange={(e) => setOnlyOffers(e.target.checked)}
                />
              </>
            )}
            <Button size="sm" variant="outline-secondary" disabled={!items.length} onClick={exportCsv}>
              <IconifyIcon icon="solar:file-download-broken" className="me-1" />
              Excel (CSV)
            </Button>
          </div>
        </div>
        {error ? (
          <div className="alert alert-danger py-2 mb-0">{error}</div>
        ) : loading && !items.length ? (
          <div className="text-muted">Yükleniyor…</div>
        ) : !items.length ? (
          <div className="text-muted">
            Henüz kayıt yok. Gösterimde müşteriye <strong>Boş Form Yazdır</strong> ile çıkan A4&apos;ü verin, geri gelince{' '}
            <strong>Değerlendirme Gir</strong> ile sisteme işleyin.
          </div>
        ) : (
          <div className="table-responsive">
            <Table size="sm" hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Tarih</th>
                  {!propertyId && <th>İlan</th>}
                  <th>Müşteri</th>
                  <th>Teklif</th>
                  <th>Yorum / Eksik yönler</th>
                  <th>Danışman</th>
                  <th className="text-end">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="text-nowrap">{day(r.showingDate)}</td>
                    {!propertyId && (
                      <td style={{ maxWidth: 220 }}>
                        <Link
                          href={`/property/details/${r.propertyId}?view=internal#gosterim-degerlendirmeleri`}
                          className="link-primary text-truncate d-block">
                          {r.property.title}
                        </Link>
                        <small className="text-muted">İlan: {money(r.property.price, r.property.currency)}</small>
                      </td>
                    )}
                    <td>
                      <div className="fw-medium">{r.visitorName || '—'}</div>
                      {r.visitorPhone && (
                        <a href={`tel:${r.visitorPhone.replace(/\s/g, '')}`} className="small text-muted">
                          {r.visitorPhone}
                        </a>
                      )}
                    </td>
                    <td className="fw-semibold">
                      <div className="text-nowrap">{money(r.offerPrice, r.offerCurrency)}</div>
                      {backSummary(r) && (
                        <small className="fw-normal text-muted d-block" style={{ maxWidth: 220 }}>
                          {backSummary(r)}
                        </small>
                      )}
                    </td>
                    <td style={{ maxWidth: 360 }} className="small">
                      {r.comments && (
                        <div className="text-truncate" title={r.comments}>
                          {r.comments}
                        </div>
                      )}
                      {r.weaknesses && (
                        <div className="text-truncate text-danger" title={r.weaknesses}>
                          − {r.weaknesses}
                        </div>
                      )}
                      {r.notes && (
                        <div className="text-truncate text-muted" title={r.notes}>
                          Not: {r.notes}
                        </div>
                      )}
                    </td>
                    <td className="small text-muted text-nowrap">{r.advisorName}</td>
                    <td className="text-end text-nowrap">
                      <a
                        className="btn btn-sm btn-light"
                        href={`/api/showing-feedbacks/${r.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Dolu PDF">
                        <IconifyIcon icon="solar:file-text-broken" />
                      </a>{' '}
                      <Button size="sm" variant="light" title="Düzenle" onClick={() => setEditing(r)}>
                        <IconifyIcon icon="solar:pen-2-broken" />
                      </Button>{' '}
                      <Button size="sm" variant="light" className="text-danger" title="Sil" onClick={() => remove(r)}>
                        <IconifyIcon icon="solar:trash-bin-2-broken" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </CardBody>
      <ShowingFeedbackFormModal
        key={editing?.id ?? 'none'}
        show={!!editing}
        onHide={() => setEditing(null)}
        propertyId={editing?.propertyId ?? propertyId ?? ''}
        defaultCurrency={defaultCurrency}
        editing={editing}
      />
    </Card>
  )
}
