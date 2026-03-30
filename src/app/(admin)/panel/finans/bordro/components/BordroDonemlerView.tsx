'use client'

import { useEffect, useState } from 'react'
import { Card, Table, Badge } from 'react-bootstrap'
import Link from 'next/link'

type Period = { id: string; year: number; month: number; status: string }

type Props = { onSelectPeriod?: (periodId: string) => void }

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Açık',
  PENDING_MANAGER_APPROVAL: 'Yönetici onayı bekliyor',
  APPROVED_BY_MANAGER: 'Yönetici onaylı',
  PENDING_FINANCE_APPROVAL: 'Finans onayı bekliyor',
  APPROVED_BY_FINANCE: 'Finans onaylı',
  PAID: 'Ödendi',
  CLOSED: 'Kilitli',
  REOPENED: 'Yeniden açıldı',
  PENDING_APPROVAL: 'Onay bekliyor',
}

export default function BordroDonemlerView({ onSelectPeriod }: Props = {}) {
  const [periods, setPeriods] = useState<Period[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/finans/closing/periods')
      .then((r) => r.json())
      .then((data) => setPeriods(Array.isArray(data) ? data : []))
      .catch(() => setPeriods([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <Card>
      <Card.Body>
        <h5 className="card-title mb-3">Bordro Dönemleri (Ay/Yıl)</h5>
        <p className="text-muted small">
          Dönem durumları: OPEN (açık), PENDING_MANAGER_APPROVAL, APPROVED_BY_MANAGER, PENDING_FINANCE_APPROVAL,
          APPROVED_BY_FINANCE, PAID (ödendi), CLOSED (kilitlendi). CLOSED dönemlerde bordro değiştirilemez.
        </p>
        {loading ? (
          <p className="text-muted">Yükleniyor...</p>
        ) : (
          <Table responsive hover className="mb-0">
            <thead>
              <tr>
                <th>Dönem</th>
                <th>Durum</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {periods.length === 0 ? (
                <tr>
                  <td colSpan={3} className="text-muted">
                    Henüz dönem yok. Satış Kapama & Prim ekranından dönem oluşturabilirsiniz.
                  </td>
                </tr>
              ) : (
                periods.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.year}-{String(p.month).padStart(2, '0')}</strong>
                    </td>
                    <td>
                      <Badge bg={p.status === 'CLOSED' ? 'secondary' : 'primary'}>
                        {STATUS_LABELS[p.status] ?? p.status}
                      </Badge>
                    </td>
                    <td>
                      {onSelectPeriod ? (
                        <button type="button" className="btn btn-link link-primary p-0" onClick={() => onSelectPeriod(p.id)}>
                          Bordroları Gör
                        </button>
                      ) : (
                        <Link href={`/panel/finans/bordro/liste?periodId=${p.id}`}>Bordroları Gör</Link>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        )}
      </Card.Body>
    </Card>
  )
}
