'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Alert, Badge, Button, Card, CardBody, Form, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { DORMANT_DAYS } from '@/lib/dormant-customers'

type Item = { id: string; name: string; phone: string; advisor: string | null; need: string; lastWhat: string; lastAt: string; days: number; planned: boolean }
type Data = { days: number; onlyMine: boolean; canSeeAll: boolean; total: number; items: Item[] }

const tomorrow10 = (offsetMinutes = 0) => {
  const d = new Date(Date.now() + 86400000)
  d.setHours(10, 0, 0, 0)
  return new Date(d.getTime() + offsetMinutes * 60000).toISOString()
}

export default function DormantCustomersView() {
  const [days, setDays] = useState(30)
  const [mine, setMine] = useState(false)
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [planned, setPlanned] = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/crm/uyuyan-musteriler?gun=${days}${mine ? '&benim=1' : ''}`, { cache: 'no-store' })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Yüklenemedi')
      setData(d)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yüklenemedi')
    }
  }, [days, mine])
  useEffect(() => {
    void load()
  }, [load])

  async function remind(items: Item[]) {
    setBusy(true)
    let ok = 0
    // Reminders are spread 15 minutes apart from 10:00 so the morning is a call list, not one alarm.
    for (const [i, item] of items.entries()) {
      const r = await fetch(`/api/customers/${item.id}/hatirlatma`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Tekrar ara (uzun süredir temas yok)', taskType: 'Musteri Aramasi', dueDate: tomorrow10(i * 15), note: `Son temas: ${item.lastWhat} (${item.days} gün önce). Aradığı: ${item.need}` }),
      })
      if (r.ok) {
        ok++
        setPlanned((s) => new Set(s).add(item.id))
      }
    }
    setBusy(false)
    toast[ok === items.length ? 'success' : 'warning'](`${ok} hatırlatma yarın 10:00'dan itibaren kuruldu`)
  }

  const open = data?.items.filter((i) => !i.planned && !planned.has(i.id)) || []
  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}
      <Card className="border-0 shadow-sm mb-3">
        <CardBody className="d-flex flex-wrap gap-3 align-items-center">
          <div className="d-flex gap-1" role="group" aria-label="Süre">
            {DORMANT_DAYS.map((d) => (
              <Button key={d} size="sm" variant={days === d ? 'primary' : 'outline-secondary'} onClick={() => setDays(d)}>
                {d}+ gün
              </Button>
            ))}
          </div>
          {data?.canSeeAll && <Form.Check type="switch" id="dormant-mine" label="Sadece benim müşterilerim" checked={mine} onChange={(e) => setMine(e.target.checked)} />}
          <span className="ms-auto small text-muted">{data ? `${data.total} müşteri, ${data.days}+ gündür temas yok` : 'Yükleniyor…'}</span>
          <Button size="sm" disabled={busy || !open.length} onClick={() => remind(open.slice(0, 40))}>
            {busy ? 'Kuruluyor…' : `Yarın aramak için hatırlat (${Math.min(open.length, 40)})`}
          </Button>
        </CardBody>
      </Card>
      <Card className="border-0 shadow-sm">
        <CardBody className="p-0">
          {data && !data.items.length ? (
            <p className="text-muted text-center py-5 mb-0">Harika, {data.days} günü geçen uyuyan müşteri yok.</p>
          ) : (
            <Table responsive hover size="sm" className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Müşteri</th>
                  <th>Aradığı</th>
                  <th>Son temas</th>
                  <th style={{ width: 160 }} />
                </tr>
              </thead>
              <tbody>
                {data?.items.map((i) => {
                  const isPlanned = i.planned || planned.has(i.id)
                  return (
                    <tr key={i.id}>
                      <td>
                        <Link href={`/customers/details?id=${i.id}`} className="fw-medium">
                          {i.name}
                        </Link>
                        <div className="small text-muted">
                          <a href={`tel:${i.phone.replace(/\s/g, '')}`} className="text-muted">
                            {i.phone}
                          </a>
                          {i.advisor && ` · ${i.advisor}`}
                        </div>
                      </td>
                      <td className="small">{i.need}</td>
                      <td className="small">
                        <Badge bg={i.days >= 60 ? 'danger' : 'warning'} text={i.days >= 60 ? undefined : 'dark'} className="me-1">
                          {i.days} gün
                        </Badge>
                        {i.lastWhat}
                      </td>
                      <td className="text-end">
                        {isPlanned ? (
                          <Badge bg="success">Hatırlatma var</Badge>
                        ) : (
                          <Button size="sm" variant="outline-primary" disabled={busy} onClick={() => remind([i])}>
                            Yarın ara
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </>
  )
}
