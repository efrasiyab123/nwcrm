'use client'

import { useEffect, useState } from 'react'
import { Card, Form } from 'react-bootstrap'

type Props = { periodId: string; setPeriodId: (id: string) => void }

export default function HakedisRaporlarView({ periodId, setPeriodId }: Props) {
  const [periods, setPeriods] = useState<{ id: string; year: number; month: number }[]>([])
  useEffect(() => {
    fetch('/api/finans/hakedis/periods').then((r) => r.json()).then((d) => Array.isArray(d) && setPeriods(d))
  }, [])
  return (
    <Card>
      <Card.Body>
        <p className="text-muted">Raporlar (PDF/Excel) ileride eklenecek. Dönem seçip özet rapor veya personel bazlı liste indirilebilecek.</p>
        <Form.Select value={periodId} onChange={(e) => setPeriodId(e.target.value)} style={{ maxWidth: 200 }}>
          <option value="">Dönem seçin</option>
          {periods.map((p) => (
            <option key={p.id} value={p.id}>{p.year}-{String(p.month).padStart(2, '0')}</option>
          ))}
        </Form.Select>
      </Card.Body>
    </Card>
  )
}
