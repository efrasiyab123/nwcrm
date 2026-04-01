'use client'

import { useMemo, useState } from 'react'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, FormControl, FormSelect, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { resolveMediaUrl } from '@/lib/mediaRef'

type MatchItem = {
  id: string
  score: number
  status: string
  scoreBreakdown: { parts?: Array<{ label?: string; score?: number; matched?: boolean }> } | null
  customer: { id: string; adSoyad: string; telefon: string; email: string; talepler: unknown }
  property: {
    id: string
    title: string
    city: string | null
    district: string | null
    price: number | null
    currency: string
    mainimage: string | null
  }
}

function statusVariant(s: string) {
  const x = s.toUpperCase()
  if (x === 'ASSIGNED') return 'primary'
  if (x === 'NOTIFIED') return 'success'
  if (x === 'REJECTED') return 'danger'
  if (x === 'SUGGESTED') return 'warning'
  return 'secondary'
}

function matchTier(score: number) {
  return score >= 80 ? 'Kesin Eşleşen' : 'Yarım Eşleşen'
}

const SmartMatchView = ({ initialItems }: { initialItems: MatchItem[] }) => {
  const [items, setItems] = useState<MatchItem[]>(initialItems)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState('ALL')
  const [noteMap, setNoteMap] = useState<Record<string, string>>({})
  const [reminderMap, setReminderMap] = useState<Record<string, string>>({})

  const filtered = useMemo(
    () => (filterStatus === 'ALL' ? items : items.filter((x) => x.status.toUpperCase() === filterStatus)),
    [filterStatus, items]
  )

  const refresh = async () => {
    const qs = filterStatus === 'ALL' ? '' : `?status=${encodeURIComponent(filterStatus)}`
    const res = await fetch(`/api/crm/smart-match${qs}`, { cache: 'no-store' })
    const data = await res.json().catch(() => [])
    setItems(Array.isArray(data) ? data : [])
  }

  const run = async () => {
    setSavingId('run')
    try {
      const res = await fetch('/api/crm/smart-match/run', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Hesaplama basarisiz')
      toast.success(`Eşleşme hesaplandı: ${(data as { total?: number }).total ?? 0} kayıt`)
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Hata')
    } finally {
      setSavingId(null)
    }
  }

  const assign = async (id: string) => {
    setSavingId(id)
    try {
      const note = noteMap[id] || ''
      const res = await fetch(`/api/crm/smart-match/${id}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Atama basarisiz')
      toast.success('Eşleşme müşteriye atandı')
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Hata')
    } finally {
      setSavingId(null)
    }
  }

  const notify = async (id: string) => {
    setSavingId(id)
    try {
      const note = noteMap[id] || ''
      const reminderAt = reminderMap[id] ? new Date(reminderMap[id]).toISOString() : undefined
      const res = await fetch(`/api/crm/smart-match/${id}/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note, reminderAt }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Bildirim basarisiz')
      toast.success('Bildirim ve hatırlatma kaydı oluşturuldu')
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Hata')
    } finally {
      setSavingId(null)
    }
  }

  const reject = async (id: string) => {
    setSavingId(id)
    try {
      const note = noteMap[id] || ''
      const res = await fetch(`/api/crm/smart-match/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'REJECTED', note }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Reddetme basarisiz')
      toast.success('Eşleşme reddedildi')
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Hata')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <Card>
      <CardHeader className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
        <CardTitle as="h4" className="mb-0">Akıllı Eşleşme</CardTitle>
        <div className="d-flex gap-2">
          <FormSelect size="sm" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} style={{ width: 180 }}>
            <option value="ALL">Tüm Durumlar</option>
            <option value="SUGGESTED">Önerilen</option>
            <option value="ASSIGNED">Atanan</option>
            <option value="NOTIFIED">Bildirilen</option>
            <option value="REJECTED">Reddedilen</option>
          </FormSelect>
          <Button size="sm" onClick={run} disabled={savingId === 'run'}>
            {savingId === 'run' ? 'Hesaplanıyor...' : 'Eşleşmeyi Çalıştır'}
          </Button>
        </div>
      </CardHeader>
      <CardBody>
        <div className="table-responsive">
          <Table hover bordered className="align-middle mb-0">
            <thead>
              <tr>
                <th>Müşteri</th>
                <th>İlan</th>
                <th>Puan</th>
                <th>Neden Eşleşti</th>
                <th>Not / Hatırlatma</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-muted py-4">Kayıt yok.</td></tr>
              ) : filtered.map((item) => {
                const parts = Array.isArray(item.scoreBreakdown?.parts) ? item.scoreBreakdown!.parts!.slice(0, 3) : []
                const img = resolveMediaUrl(item.property.mainimage)
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="fw-semibold">{item.customer.adSoyad}</div>
                      <small className="text-muted">{item.customer.telefon}</small>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        {img && <img src={img} alt="" width={44} height={32} className="rounded border object-fit-cover" />}
                        <div>
                          <div className="fw-semibold">{item.property.title}</div>
                          <small className="text-muted">{[item.property.district, item.property.city].filter(Boolean).join(' / ') || '-'}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <Badge bg={item.score >= 80 ? 'success' : 'warning'}>{item.score}</Badge>
                        <Badge bg={item.score >= 80 ? 'success' : 'secondary'}>{matchTier(item.score)}</Badge>
                        <Badge bg={statusVariant(item.status)}>{item.status}</Badge>
                      </div>
                    </td>
                    <td>
                      {parts.length === 0 ? '-' : parts.map((p, i) => (
                        <div key={i} className="small">{p.label || 'Kriter'}: <b>{p.score || 0}</b></div>
                      ))}
                    </td>
                    <td style={{ minWidth: 220 }}>
                      <FormControl
                        size="sm"
                        placeholder="Not"
                        className="mb-2"
                        value={noteMap[item.id] || ''}
                        onChange={(e) => setNoteMap((m) => ({ ...m, [item.id]: e.target.value }))}
                      />
                      <FormControl
                        size="sm"
                        type="datetime-local"
                        value={reminderMap[item.id] || ''}
                        onChange={(e) => setReminderMap((m) => ({ ...m, [item.id]: e.target.value }))}
                      />
                    </td>
                    <td>
                      <div className="d-flex gap-1 flex-wrap">
                        <Button size="sm" variant="primary" disabled={savingId === item.id} onClick={() => assign(item.id)}>İliştir</Button>
                        <Button size="sm" variant="success" disabled={savingId === item.id} onClick={() => notify(item.id)}>Bildir</Button>
                        <Button size="sm" variant="danger" disabled={savingId === item.id} onClick={() => reject(item.id)}>Reddet</Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        </div>
      </CardBody>
    </Card>
  )
}

export default SmartMatchView
