'use client'

import { useEffect, useState } from 'react'
import { Card, Table, Button } from 'react-bootstrap'

const REMINDER_TYPE_LABELS: Record<string, string> = {
  EXPIRY_30: 'Bitiş (30 gün)',
  EXPIRED: 'Süresi doldu',
  VADE: 'Vade yaklaşınca',
  FATURA_GECIKME: 'Fatura gecikmesi',
  TAHSILAT_GECIKME: 'Tahsilat gecikmesi',
}

type Reminder = {
  type: string
  contractId: string
  contractNo: string
  contractName: string
  cariName: string
  dueDate: string
  message: string
  daysLeft?: number
}

type Props = { onOpenContract: (id: string) => void }

export default function SozlesmeRemindersView({ onOpenContract }: Props) {
  const [list, setList] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch('/api/finans/contracts/reminders?inDays=60')
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false))
  }, [])

  return (
    <Card>
      <Card.Header><strong>Hatırlatmalar</strong> — Bitiş ve vadesi geçen fatura planları</Card.Header>
      <Card.Body className="p-0">
        {loading ? (
          <p className="text-muted p-3 mb-0">Yükleniyor...</p>
        ) : list.length === 0 ? (
          <p className="text-muted p-3 mb-0">Yaklaşan hatırlatma yok.</p>
        ) : (
          <Table size="sm" className="mb-0">
            <thead>
              <tr>
                <th>Tür</th>
                <th>Sözleşme</th>
                <th>Cari</th>
                <th>Tarih</th>
                <th>Mesaj</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((r, i) => (
                <tr key={i}>
                  <td>{REMINDER_TYPE_LABELS[r.type] ?? r.type}</td>
                  <td>{r.contractNo} — {r.contractName}</td>
                  <td>{r.cariName}</td>
                  <td>{r.dueDate}</td>
                  <td>{r.message}</td>
                  <td><Button size="sm" variant="outline-primary" onClick={() => onOpenContract(r.contractId)}>Detay</Button></td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card.Body>
    </Card>
  )
}
