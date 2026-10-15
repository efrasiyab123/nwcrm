'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Badge, Button, Card, CardBody, Col, Form, Row } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import type { ActivityKind, ActivityReport, ActivityTag, Period } from '@/lib/personal-activity'

const PERIOD_OPTIONS: Array<[Period, string]> = [
  ['bu-hafta', 'Bu hafta'],
  ['gecen-hafta', 'Geçen hafta'],
  ['bu-ay', 'Bu ay'],
  ['gecen-ay', 'Geçen ay'],
  ['ozel', 'Tarih seç'],
]

type CardKey = ActivityTag | 'KISI' | 'GORUSME'
const CARDS: Array<{ key: CardKey; label: string; hint: string; icon: string; tone: string }> = [
  { key: 'KISI', label: 'İlgilenilen müşteri', hint: 'Bu dönemde işlem yapılan', icon: 'solar:users-group-rounded-linear', tone: 'primary' },
  { key: 'YENI', label: 'Yeni eklenen', hint: 'Sizin açtığınız kayıtlar', icon: 'solar:user-plus-linear', tone: 'success' },
  { key: 'ARIYOR', label: 'Yer arıyor', hint: 'Aktif talebi olanlar', icon: 'solar:magnifer-linear', tone: 'info' },
  { key: 'TAKAS', label: 'Takas istiyor', hint: 'Mülkünü verip yer arayan', icon: 'solar:transfer-horizontal-linear', tone: 'warning' },
  { key: 'SUNDU', label: 'Mülk sundu', hint: 'Satan / kiraya veren', icon: 'solar:home-add-linear', tone: 'secondary' },
  { key: 'GORUSME', label: 'Görüşülen', hint: 'Not veya görüşme kaydı', icon: 'solar:phone-calling-linear', tone: 'dark' },
]
const TAG_LABEL: Record<ActivityTag, string> = { YENI: 'Yeni', ARIYOR: 'Yer arıyor', TAKAS: 'Takas', SUNDU: 'Mülk sundu', HATIRLATMA: 'Hatırlatma var' }
const TAG_TONE: Record<ActivityTag, string> = { YENI: 'success', ARIYOR: 'info', TAKAS: 'warning', SUNDU: 'secondary', HATIRLATMA: 'danger' }
const KIND_ICON: Record<ActivityKind, string> = {
  CUSTOMER: 'solar:user-plus-linear',
  REQUEST: 'solar:magnifer-linear',
  EXCHANGE: 'solar:transfer-horizontal-linear',
  OFFER: 'solar:home-add-linear',
  NOTE: 'solar:chat-line-linear',
  MEETING: 'solar:users-group-two-rounded-linear',
  REMINDER: 'solar:alarm-linear',
  UPDATE: 'solar:pen-2-linear',
}

const dt = (iso: string) => new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
const d = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })

type Props = {
  report: ActivityReport
  period: Period
  fromYmd: string
  toYmd: string
  staff: Array<{ id: string; name: string }>
  selectedUserId: string
  initialTag?: string
}

export default function ActivityReportView({ report, period, fromYmd, toYmd, staff, selectedUserId, initialTag }: Props) {
  const router = useRouter()
  const [filter, setFilter] = useState<CardKey | null>(CARDS.some((c) => c.key === initialTag) ? (initialTag as CardKey) : null)
  const [from, setFrom] = useState(fromYmd)
  const [to, setTo] = useState(toYmd)
  const [compact, setCompact] = useState(false)

  const go = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    const merged = { donem: period, kisi: selectedUserId, ...next }
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v)
    if (merged.donem !== 'ozel') {
      p.delete('baslangic')
      p.delete('bitis')
    }
    router.push(`/panel/crm/ozetim?${p}`)
  }

  const rows = useMemo(() => {
    if (!filter || filter === 'KISI') return report.rows
    if (filter === 'GORUSME') return report.rows.filter((r) => r.events.some((e) => e.kind === 'NOTE' || e.kind === 'MEETING'))
    return report.rows.filter((r) => r.tags.includes(filter))
  }, [filter, report.rows])
  const activeCard = CARDS.find((c) => c.key === filter)

  return (
    <div className="activity-report">
      <style>{`
        @media print {
          .activity-report .card { box-shadow: none !important; border: 0 !important; }
          .activity-report table { font-size: 10.5px; }
          .activity-report tr { break-inside: avoid; }
          .activity-report a { color: inherit !important; text-decoration: none !important; }
          @page { size: A4 landscape; margin: 12mm; }
        }
      `}</style>

      <Card className="border-0 shadow-sm mb-3 d-print-none">
        <CardBody>
          <Row className="g-2 align-items-end">
            <Col lg={5}>
              <Form.Label className="small text-muted mb-1">Dönem</Form.Label>
              <div className="d-flex flex-wrap gap-1" role="group" aria-label="Dönem">
                {PERIOD_OPTIONS.map(([key, label]) => (
                  <Button
                    key={key}
                    size="sm"
                    variant={period === key ? 'primary' : 'outline-secondary'}
                    onClick={() => (key === 'ozel' ? go({ donem: 'ozel', baslangic: from, bitis: to }) : go({ donem: key }))}>
                    {label}
                  </Button>
                ))}
              </div>
            </Col>
            {period === 'ozel' && (
              <Col lg={4}>
                <Form
                  className="d-flex gap-2 align-items-end"
                  onSubmit={(e) => {
                    e.preventDefault()
                    go({ donem: 'ozel', baslangic: from, bitis: to })
                  }}>
                  <Form.Group controlId="rapor-baslangic">
                    <Form.Label className="small text-muted mb-1">Başlangıç</Form.Label>
                    <Form.Control size="sm" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                  </Form.Group>
                  <Form.Group controlId="rapor-bitis">
                    <Form.Label className="small text-muted mb-1">Bitiş</Form.Label>
                    <Form.Control size="sm" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
                  </Form.Group>
                  <Button size="sm" type="submit">
                    Göster
                  </Button>
                </Form>
              </Col>
            )}
            {staff.length > 0 && (
              <Col lg={period === 'ozel' ? 3 : 4}>
                <Form.Group controlId="rapor-personel">
                  <Form.Label className="small text-muted mb-1">Personel</Form.Label>
                  <Form.Select size="sm" value={selectedUserId} onChange={(e) => go({ kisi: e.target.value })}>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            )}
            <Col className="d-flex gap-2 justify-content-lg-end">
              <Form.Check type="switch" id="rapor-kisa" label="Kısa liste" checked={compact} onChange={(e) => setCompact(e.target.checked)} className="small mt-1" />
              <Button size="sm" variant="primary" onClick={() => window.print()}>
                <IconifyIcon icon="solar:printer-minimalistic-linear" className="me-1" /> Yazdır / PDF
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>

      <div className="mb-3">
        <h4 className="mb-1">
          {report.user.name} · {report.label}
        </h4>
        <p className="text-muted small mb-0">
          {d(report.from)} – {d(new Date(new Date(report.to).getTime() - 1).toISOString())}
          {activeCard && <> · Filtre: {activeCard.label}</>}
          {report.importedCount > 0 && <> · Ayrıca rehberden {report.importedCount.toLocaleString('tr-TR')} kişi toplu aktarıldı (listede gösterilmez)</>}
        </p>
      </div>

      <Row className="g-2 mb-3">
        {CARDS.map((c) => {
          const value = report.summary[c.key]
          const selected = filter === c.key
          return (
            <Col key={c.key} xs={6} md={4} xl={2}>
              <button
                type="button"
                className={`w-100 h-100 text-start border rounded-3 p-3 bg-body ${selected ? `border-${c.tone} border-2` : ''}`}
                aria-pressed={selected}
                onClick={() => setFilter(selected ? null : c.key)}>
                <div className="d-flex justify-content-between align-items-start">
                  <span className="fs-3 fw-semibold">{value}</span>
                  <IconifyIcon icon={c.icon} className={`fs-4 text-${c.tone} d-print-none`} />
                </div>
                <div className="fw-medium small">{c.label}</div>
                <div className="text-muted small d-print-none">{c.hint}</div>
              </button>
            </Col>
          )
        })}
      </Row>

      {report.summary.GECIKEN > 0 && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center d-print-none">
          <span>
            <IconifyIcon icon="solar:alarm-linear" className="me-1" /> {report.summary.GECIKEN} hatırlatmanızın zamanı geçti.
          </span>
          <Link href="/panel/crm/hatirlatmalar" className="btn btn-sm btn-danger">
            Hatırlatmalarıma git
          </Link>
        </div>
      )}

      <Card className="border-0 shadow-sm">
        <CardBody className="p-0">
          {!rows.length ? (
            <div className="text-center text-muted py-5">
              {filter ? 'Bu filtreye uyan müşteri yok.' : 'Bu dönemde müşterilerle ilgili kayıtlı bir işlem yok.'}
              {filter && (
                <div>
                  <Button variant="link" size="sm" onClick={() => setFilter(null)}>
                    Filtreyi kaldır
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-top mb-0">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: '18%' }}>Müşteri</th>
                    <th style={{ width: compact ? '22%' : '34%' }}>Ne yapıldı</th>
                    <th>Aradığı</th>
                    <th>Sunduğu</th>
                    <th style={{ width: '14%' }}>Sıradaki</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.customer.id}>
                      <td>
                        <Link href={`/customers/details?id=${r.customer.id}`} className="fw-medium">
                          {r.customer.adSoyad}
                        </Link>
                        <div className="small text-muted">{r.customer.telefon}</div>
                        <div className="d-flex flex-wrap gap-1 mt-1">
                          {r.tags.map((t) => (
                            <Badge key={t} bg={TAG_TONE[t]} className="fw-normal">
                              {TAG_LABEL[t]}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="small">
                        {compact ? (
                          <>
                            {r.events.length} işlem · son: {dt(r.lastAt)}
                          </>
                        ) : (
                          <ul className="list-unstyled mb-0">
                            {r.events.map((e, i) => (
                              <li key={i} className="mb-1">
                                <IconifyIcon icon={KIND_ICON[e.kind]} className="me-1 text-muted d-print-none" />
                                <span className="text-muted">{dt(e.at)}</span> — {e.text}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="small">{r.arayisi.length ? r.arayisi.map((a, i) => <div key={i}>{a}</div>) : <span className="text-muted">—</span>}</td>
                      <td className="small">{r.sundugu.length ? r.sundugu.map((a, i) => <div key={i}>{a}</div>) : <span className="text-muted">—</span>}</td>
                      <td className="small">
                        {r.sonraki ? (
                          <>
                            <div className={r.sonraki.overdue ? 'text-danger fw-medium' : ''}>{dt(r.sonraki.dueDate)}</div>
                            <div>{r.sonraki.title.replace(`${r.customer.adSoyad}: `, '')}</div>
                          </>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
      <p className="small text-muted mt-2 d-none d-print-block">
        New World Emlak CRM · {report.user.name} · hazırlandı: {new Date(report.generatedAt).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}
      </p>
    </div>
  )
}
