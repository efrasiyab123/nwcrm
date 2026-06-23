'use client'

import { useState } from 'react'
import { Badge, Button, Card, CardBody, CardHeader, Table } from 'react-bootstrap'
import type { MessageLog } from './types'

type Props = {
  logs: MessageLog[]
  page: number
  totalPages: number
  onRefresh: (params?: { page?: number; q?: string; status?: string; mode?: string }) => void
}

export default function LogsPanel({ logs, page, totalPages, onRefresh }: Props) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [mode, setMode] = useState('')

  return (
    <Card>
      <CardHeader className="fw-semibold d-flex justify-content-between align-items-center">
        <span>Gönderim Geçmişi</span>
        <Button size="sm" variant="outline-secondary" onClick={() => onRefresh({ page, q, status, mode })}>
          Yenile
        </Button>
      </CardHeader>
      <CardBody className="p-0">
        <div className="d-flex gap-2 p-2 border-bottom">
          <input className="form-control form-control-sm" placeholder="Numara ara" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="form-select form-select-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tüm durumlar</option>
            <option value="SENT">SENT</option>
            <option value="FAILED">FAILED</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="READ">READ</option>
          </select>
          <select className="form-select form-select-sm" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="">Tüm modlar</option>
            <option value="single">single</option>
            <option value="selected">selected</option>
            <option value="all">all</option>
          </select>
          <Button size="sm" onClick={() => onRefresh({ page: 1, q, status, mode })}>
            Filtrele
          </Button>
        </div>
        <div className="table-responsive">
          <Table hover className="mb-0 align-middle">
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Numara</th>
                <th>Müşteri</th>
                <th>Kampanya</th>
                <th>Carousel</th>
                <th>Template</th>
                <th>Mod</th>
                <th>Durum</th>
                <th>Detay</th>
                <th>Gönderen</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="text-nowrap small">{new Date(l.createdAt).toLocaleString('tr-TR')}</td>
                  <td>{l.toPhone}</td>
                  <td>{l.customer?.adSoyad || '-'}</td>
                  <td>{l.campaign?.name || '-'}</td>
                  <td>{l.carousel?.name || '-'}</td>
                  <td className="small">{l.templateName}</td>
                  <td className="small">{l.mode || '-'}</td>
                  <td>
                    <Badge bg={l.status === 'FAILED' ? 'danger' : 'success'}>{l.status}</Badge>
                  </td>
                  <td className="small text-muted" style={{ maxWidth: 280 }}>
                    {l.status === 'SENT' ? l.messageId : l.errorMessage}
                  </td>
                  <td className="small">
                    {l.createdByUser
                      ? [l.createdByUser.firstName, l.createdByUser.lastName].filter(Boolean).join(' ') ||
                        l.createdByUser.email
                      : '-'}
                  </td>
                </tr>
              ))}
              {!logs.length && (
                <tr>
                  <td colSpan={10} className="text-muted text-center py-3">
                    Henüz gönderim yok.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
        <div className="d-flex justify-content-end align-items-center gap-2 p-2 border-top">
          <Button size="sm" variant="outline-secondary" disabled={page <= 1} onClick={() => onRefresh({ page: page - 1, q, status, mode })}>
            Önceki
          </Button>
          <span className="small text-muted">
            Sayfa {page} / {totalPages}
          </span>
          <Button
            size="sm"
            variant="outline-secondary"
            disabled={page >= totalPages}
            onClick={() => onRefresh({ page: page + 1, q, status, mode })}
          >
            Sonraki
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}
