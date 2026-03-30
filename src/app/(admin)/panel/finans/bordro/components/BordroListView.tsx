'use client'

import { useEffect, useState } from 'react'
import { Card, Table, Badge, Form } from 'react-bootstrap'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

type Period = { id: string; year: number; month: number; status: string }
type PayrollRow = {
  id: string
  totalBrut: number
  totalDeductions: number
  payableNet: number
  paidAmount: number
  status: string
  period: Period
  user: { id: string; firstName: string | null; lastName: string | null; email: string }
}

type Props = {
  onSelectDetail?: (id: string) => void
  onNavigateToCreate?: () => void
}

export default function BordroListView({ onSelectDetail, onNavigateToCreate }: Props = {}) {
  const searchParams = useSearchParams()
  const periodIdParam = searchParams.get('periodId') ?? ''
  const [periods, setPeriods] = useState<Period[]>([])
  const [periodId, setPeriodId] = useState(periodIdParam)
  const [payrolls, setPayrolls] = useState<PayrollRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/finans/closing/periods')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : []
        setPeriods(list)
        if (periodIdParam && list.some((p: Period) => p.id === periodIdParam)) setPeriodId(periodIdParam)
        else if (list.length && !periodId) setPeriodId(list[0].id)
      })
      .catch(() => setPeriods([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!periodId) {
      setPayrolls([])
      return
    }
    setLoading(true)
    fetch(`/api/finans/closing/payroll?periodId=${periodId}`)
      .then((r) => r.json())
      .then((data) => setPayrolls(Array.isArray(data) ? data : []))
      .catch(() => setPayrolls([]))
      .finally(() => setLoading(false))
  }, [periodId])

  const formatMoney = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)

  return (
    <Card>
      <Card.Body>
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <Form.Select
            style={{ width: '180px' }}
            value={periodId}
            onChange={(e) => setPeriodId(e.target.value)}
            disabled={loading}
          >
            <option value="">Tüm dönemler</option>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.year}-{String(p.month).padStart(2, '0')}
              </option>
            ))}
          </Form.Select>
          {onNavigateToCreate ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={onNavigateToCreate}>
              Yeni bordro oluştur
            </button>
          ) : (
            <Link href="/panel/finans/bordro/olustur" className="btn btn-primary btn-sm">
              Yeni bordro oluştur
            </Link>
          )}
        </div>
        {loading ? (
          <p className="text-muted">Yükleniyor...</p>
        ) : (
          <Table responsive hover className="mb-0">
            <thead>
              <tr>
                <th>Personel</th>
                <th>Dönem</th>
                <th className="text-end">Brüt</th>
                <th className="text-end">Kesinti</th>
                <th className="text-end">Net</th>
                <th className="text-end">Ödenen</th>
                <th>Durum</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {payrolls.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-muted">
                    Bu dönemde bordro kaydı yok.
                  </td>
                </tr>
              ) : (
                payrolls.map((p) => (
                  <tr key={p.id}>
                    <td>{[p.user.firstName, p.user.lastName].filter(Boolean).join(' ') || p.user.email}</td>
                    <td>
                      {p.period?.year}-{String(p.period?.month ?? 0).padStart(2, '0')}
                    </td>
                    <td className="text-end">{formatMoney(p.totalBrut)}</td>
                    <td className="text-end">{formatMoney(p.totalDeductions)}</td>
                    <td className="text-end">{formatMoney(p.payableNet)}</td>
                    <td className="text-end">{formatMoney(p.paidAmount)}</td>
                    <td>
                      <Badge bg="secondary">{p.status}</Badge>
                    </td>
                    <td>
                      {onSelectDetail ? (
                        <button type="button" className="btn btn-link link-primary p-0" onClick={() => onSelectDetail(p.id)}>
                          Detay
                        </button>
                      ) : (
                        <Link href={`/panel/finans/bordro/${p.id}`}>Detay</Link>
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
