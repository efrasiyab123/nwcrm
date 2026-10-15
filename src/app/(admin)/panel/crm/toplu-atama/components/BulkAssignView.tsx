'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Alert, Badge, Button, Card, CardBody, Col, Form, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { BULK_FILTERS, type BulkFilter } from '@/lib/customer-bulk-filters'

type Item = { id: string; adSoyad: string; telefon: string; firmaAdi: string | null; kaynak: string | null; createdAt: string; advisor: string | null }
type Data = { total: number; page: number; pages: number; counts: Record<string, number>; advisors: Array<{ id: string; name: string }>; items: Item[] }
type Action = 'assign' | 'distribute' | 'deactivate'

export default function BulkAssignView() {
  const [filter, setFilter] = useState<BulkFilter>('danismansiz')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [allMatching, setAllMatching] = useState(false)
  const [action, setAction] = useState<Action>('distribute')
  const [advisorIds, setAdvisorIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const p = new URLSearchParams({ filtre: filter, q, sayfa: String(page) })
      const r = await fetch(`/api/crm/customer-bulk?${p}`, { cache: 'no-store' })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Yüklenemedi')
      setData(d)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yüklenemedi')
    }
  }, [filter, q, page])
  useEffect(() => {
    const t = setTimeout(() => void load(), 250)
    return () => clearTimeout(t)
  }, [load])

  const resetSelection = () => {
    setPicked(new Set())
    setAllMatching(false)
  }
  const count = allMatching ? data?.total || 0 : picked.size
  const pageIds = useMemo(() => data?.items.map((i) => i.id) || [], [data])
  const pageAllPicked = pageIds.length > 0 && pageIds.every((id) => picked.has(id))
  const share = action === 'distribute' && advisorIds.length ? Math.ceil(count / advisorIds.length) : 0

  async function run() {
    if (!count) return toast.error('Önce müşteri seçin')
    if (action !== 'deactivate' && !advisorIds.length) return toast.error('Danışman seçin')
    const verb = action === 'deactivate' ? 'pasife alınsın' : action === 'assign' ? 'seçilen danışmana atansın' : `${advisorIds.length} danışmana sırayla dağıtılsın`
    if (!window.confirm(`${count.toLocaleString('tr-TR')} müşteri ${verb} mı?`)) return
    setBusy(true)
    try {
      const r = await fetch('/api/crm/customer-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, advisorIds, ...(allMatching ? { filter, q } : { ids: [...picked] }) }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'İşlem yapılamadı')
      toast.success(`${d.count.toLocaleString('tr-TR')} müşteri güncellendi`)
      resetSelection()
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'İşlem yapılamadı')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}
      <Row className="g-2 mb-3">
        {(Object.keys(BULK_FILTERS) as BulkFilter[]).map((key) => (
          <Col key={key} xs={6} lg={3}>
            <button
              type="button"
              aria-pressed={filter === key}
              className={`w-100 h-100 text-start border rounded-3 p-3 bg-body ${filter === key ? 'border-primary border-2' : ''}`}
              onClick={() => {
                setFilter(key)
                setPage(1)
                resetSelection()
              }}>
              <div className="fs-3 fw-semibold">{data?.counts[key]?.toLocaleString('tr-TR') ?? '…'}</div>
              <div className="small">{BULK_FILTERS[key]}</div>
            </button>
          </Col>
        ))}
      </Row>

      <Card className="border-0 shadow-sm mb-3">
        <CardBody>
          <Row className="g-2 align-items-end">
            <Col lg={3}>
              <Form.Label className="small text-muted mb-1">İşlem</Form.Label>
              <Form.Select value={action} onChange={(e) => { setAction(e.target.value as Action); setAdvisorIds([]) }}>
                <option value="distribute">Danışmanlara sırayla dağıt</option>
                <option value="assign">Tek danışmana ata</option>
                <option value="deactivate">Pasife al (müşteri değil)</option>
              </Form.Select>
            </Col>
            {action !== 'deactivate' && (
              <Col lg={6}>
                <Form.Label className="small text-muted mb-1">{action === 'assign' ? 'Danışman' : 'Danışmanlar (birden fazla seçin)'}</Form.Label>
                <div className="d-flex flex-wrap gap-2">
                  {data?.advisors.map((a) => {
                    const on = advisorIds.includes(a.id)
                    return (
                      <Button
                        key={a.id}
                        size="sm"
                        variant={on ? 'primary' : 'outline-secondary'}
                        aria-pressed={on}
                        onClick={() => setAdvisorIds(action === 'assign' ? [a.id] : on ? advisorIds.filter((x) => x !== a.id) : [...advisorIds, a.id])}>
                        {a.name}
                      </Button>
                    )
                  })}
                </div>
              </Col>
            )}
            <Col className="text-lg-end">
              <div className="small text-muted mb-1">
                {count ? `${count.toLocaleString('tr-TR')} müşteri seçili` : 'Seçim yok'}
                {share > 0 && ` · kişi başı ~${share.toLocaleString('tr-TR')}`}
              </div>
              <Button disabled={busy || !count} variant={action === 'deactivate' ? 'danger' : 'primary'} onClick={run}>
                {busy ? 'Uygulanıyor…' : 'Uygula'}
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardBody>
          <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
            <Form.Control style={{ maxWidth: 320 }} aria-label="Ad veya telefonla ara" placeholder="Ad, firma veya telefon" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); resetSelection() }} />
            {data && data.total > pageIds.length && (pageAllPicked || allMatching) && (
              <Button size="sm" variant={allMatching ? 'primary' : 'outline-primary'} onClick={() => setAllMatching((v) => !v)}>
                {allMatching ? `Filtredeki ${data.total.toLocaleString('tr-TR')} müşterinin tümü seçili` : `Filtredeki ${data.total.toLocaleString('tr-TR')} müşterinin tümünü seç`}
              </Button>
            )}
            <span className="ms-auto small text-muted">{data?.total.toLocaleString('tr-TR')} kayıt</span>
          </div>
          <Table responsive hover size="sm" className="align-middle mb-2">
            <thead>
              <tr>
                <th style={{ width: 36 }}>
                  <Form.Check
                    aria-label="Bu sayfadakilerin tümünü seç"
                    checked={pageAllPicked || allMatching}
                    onChange={(e) => {
                      setAllMatching(false)
                      const next = new Set(picked)
                      pageIds.forEach((id) => (e.target.checked ? next.add(id) : next.delete(id)))
                      setPicked(next)
                    }}
                  />
                </th>
                <th>Ad soyad</th>
                <th>Telefon</th>
                <th>Kaynak</th>
                <th>Danışman</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Form.Check
                      aria-label={`${c.adSoyad} seç`}
                      checked={allMatching || picked.has(c.id)}
                      disabled={allMatching}
                      onChange={(e) => {
                        const next = new Set(picked)
                        if (e.target.checked) next.add(c.id)
                        else next.delete(c.id)
                        setPicked(next)
                      }}
                    />
                  </td>
                  <td>
                    <Link href={`/customers/details?id=${c.id}`}>{c.adSoyad}</Link>
                    {c.firmaAdi && <div className="small text-muted">{c.firmaAdi}</div>}
                  </td>
                  <td className="small">{c.telefon}</td>
                  <td className="small">{c.kaynak || '—'}</td>
                  <td className="small">{c.advisor || <Badge bg="warning" text="dark">Yok</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {data && data.pages > 1 && (
            <div className="d-flex justify-content-center align-items-center gap-3">
              <Button size="sm" variant="outline-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Önceki
              </Button>
              <span className="small">
                {data.page} / {data.pages}
              </span>
              <Button size="sm" variant="outline-secondary" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
                Sonraki
              </Button>
            </div>
          )}
        </CardBody>
      </Card>
    </>
  )
}
