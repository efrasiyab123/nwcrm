'use client'

import { useEffect, useState } from 'react'
import { Button, Card, CardBody, CardHeader, Table } from 'react-bootstrap'

type Campaign = {
  id: string
  name: string
  scenario?: string | null
  templateName: string
  recipientMode: string
  status: string
  createdAt: string
  _count?: { logs?: number; audience?: number }
}

export default function CampaignsPanel() {
  const [items, setItems] = useState<Campaign[]>([])

  const load = async () => {
    const res = await fetch('/api/whatsapp/campaigns', { cache: 'no-store' })
    const data = (await res.json().catch(() => ({}))) as { items?: Campaign[] }
    setItems(Array.isArray(data.items) ? data.items : [])
  }

  useEffect(() => {
    load().catch(() => undefined)
  }, [])

  return (
    <Card>
      <CardHeader className="fw-semibold d-flex justify-content-between align-items-center">
        <span>Kampanyalar</span>
        <Button size="sm" variant="outline-secondary" onClick={load}>
          Yenile
        </Button>
      </CardHeader>
      <CardBody className="p-0">
        <div className="table-responsive">
          <Table hover className="mb-0">
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Ad</th>
                <th>Senaryo</th>
                <th>Template</th>
                <th>Mod</th>
                <th>Hedef</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="small text-nowrap">{new Date(item.createdAt).toLocaleString('tr-TR')}</td>
                  <td>{item.name}</td>
                  <td>{item.scenario || '-'}</td>
                  <td>{item.templateName}</td>
                  <td>{item.recipientMode}</td>
                  <td>{item._count?.audience || 0}</td>
                  <td>{item.status}</td>
                </tr>
              ))}
              {!items.length && (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-3">
                    Henüz kampanya yok.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
      </CardBody>
    </Card>
  )
}
