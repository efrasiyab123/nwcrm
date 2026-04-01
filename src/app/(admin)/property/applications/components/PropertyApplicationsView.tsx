'use client'

import { useMemo, useState } from 'react'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, FormControl, FormSelect, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

type ApplicationItem = {
  id: string
  adSoyad: string
  telefon: string
  email: string
  sehir: string | null
  ilce: string | null
  createdAt: string
  ozelNot: string | null
  talepler: unknown
}

type TalepLike = {
  durum?: string
  kategori?: string
  islemTipi?: string
  aciklama?: string
  reviewNote?: string
}

function getTalep(item: ApplicationItem): TalepLike {
  if (!Array.isArray(item.talepler) || item.talepler.length === 0) return {}
  const first = item.talepler[0]
  return typeof first === 'object' && first !== null ? (first as TalepLike) : {}
}

function statusBadge(status: string) {
  const s = status.toLowerCase()
  if (s.includes('onay')) return 'success'
  if (s.includes('ret')) return 'danger'
  if (s.includes('incele')) return 'warning'
  return 'secondary'
}

const PropertyApplicationsView = ({ initialData }: { initialData: ApplicationItem[] }) => {
  const [records, setRecords] = useState<ApplicationItem[]>(initialData)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [statuses, setStatuses] = useState<Record<string, string>>({})
  const [savingId, setSavingId] = useState<string | null>(null)

  const rows = useMemo(() => {
    return records.map((r) => {
      const talep = getTalep(r)
      const currentStatus = statuses[r.id] ?? talep.durum ?? 'Yeni'
      const currentNote = notes[r.id] ?? talep.reviewNote ?? r.ozelNot ?? ''
      return { ...r, talep, currentStatus, currentNote }
    })
  }, [notes, records, statuses])

  const save = async (id: string, durum: string, reviewNote: string) => {
    setSavingId(id)
    try {
      const res = await fetch(`/api/property-applications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durum, reviewNote }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Kaydedilemedi')
      setRecords((prev) =>
        prev.map((x) =>
          x.id === id
            ? {
                ...x,
                talepler: [{ ...(getTalep(x) as object), durum, reviewNote }],
                ozelNot: reviewNote || x.ozelNot,
              }
            : x
        )
      )
      toast.success('Başvuru güncellendi')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Guncelleme hatasi')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <Card>
      <CardHeader className="d-flex justify-content-between align-items-center">
        <CardTitle as="h4" className="mb-0">
          Talepler / Başvurular
        </CardTitle>
        <Badge bg="info">{rows.length} kayıt</Badge>
      </CardHeader>
      <CardBody>
        <div className="table-responsive">
          <Table hover bordered className="align-middle mb-0">
            <thead>
              <tr>
                <th>Ad Soyad</th>
                <th>Telefon</th>
                <th>Kategori</th>
                <th>İşlem Tipi</th>
                <th>Konum</th>
                <th>Mesaj</th>
                <th>Durum</th>
                <th>İnceleme Notu</th>
                <th>Tarih</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center text-muted py-4">
                    Henüz web başvurusu yok.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="fw-semibold">{row.adSoyad}</div>
                      <small className="text-muted">{row.email || '-'}</small>
                    </td>
                    <td>{row.telefon}</td>
                    <td>{row.talep.kategori || '-'}</td>
                    <td>{row.talep.islemTipi || '-'}</td>
                    <td>{[row.ilce, row.sehir].filter(Boolean).join(' / ') || '-'}</td>
                    <td style={{ minWidth: 220 }}>{row.talep.aciklama || row.ozelNot || '-'}</td>
                    <td>
                      <div className="d-flex gap-2 align-items-center">
                        <Badge bg={statusBadge(row.currentStatus)}>{row.currentStatus}</Badge>
                        <FormSelect
                          size="sm"
                          value={row.currentStatus}
                          onChange={(e) => setStatuses((p) => ({ ...p, [row.id]: e.target.value }))}
                        >
                          <option>Yeni</option>
                          <option>İncelemede</option>
                          <option>Onaylandı</option>
                          <option>Reddedildi</option>
                        </FormSelect>
                      </div>
                    </td>
                    <td style={{ minWidth: 220 }}>
                      <FormControl
                        size="sm"
                        value={row.currentNote}
                        onChange={(e) => setNotes((p) => ({ ...p, [row.id]: e.target.value }))}
                        placeholder="Not girin..."
                      />
                    </td>
                    <td>{new Date(row.createdAt).toLocaleDateString('tr-TR')}</td>
                    <td>
                      <Button
                        size="sm"
                        disabled={savingId === row.id}
                        onClick={() => save(row.id, row.currentStatus, row.currentNote)}
                      >
                        {savingId === row.id ? 'Kaydediliyor...' : 'Kaydet'}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      </CardBody>
    </Card>
  )
}

export default PropertyApplicationsView
