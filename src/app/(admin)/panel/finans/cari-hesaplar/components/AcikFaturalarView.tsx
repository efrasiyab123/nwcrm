'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, InputGroup } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../components/AddCariModal'

type OpenInv = {
  id: string
  type: string
  series: string | null
  number: string | null
  invoiceDate: string
  dueDate: string
  totalAmount: number
  paidAmount: number
  remaining: number
  status: string
  cashCari: { id: string; name: string; type: string }
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

export default function AcikFaturalarView() {
  const [list, setList] = useState<OpenInv[]>([])
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [filterCari, setFilterCari] = useState('')
  const [loading, setLoading] = useState(true)
  const [showAddCari, setShowAddCari] = useState(false)

  useEffect(() => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
  }, [])

  useEffect(() => {
    setLoading(true)
    const url = filterCari
      ? `/api/finans/cari-hesaplar/open-invoices?cashCariId=${encodeURIComponent(filterCari)}`
      : '/api/finans/cari-hesaplar/open-invoices'
    fetch(url)
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false))
  }, [filterCari])

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <InputGroup style={{ maxWidth: 400 }}>
            <Form.Select value={filterCari} onChange={(e) => setFilterCari(e.target.value)}>
              <option value="">Tüm cariler</option>
              {caris.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Form.Select>
            <Button variant="outline-secondary" size="sm" onClick={() => setShowAddCari(true)} title="Yeni cari ekle">+ Cari</Button>
          </InputGroup>
        </Card.Body>
      </Card>

      <AddCariModal
        show={showAddCari}
        onHide={() => setShowAddCari(false)}
        onSuccess={() => {
          fetch('/api/finans/caris').then((r) => r.json()).then((d) => Array.isArray(d) && setCaris(d))
          setShowAddCari(false)
          toast.success('Cari eklendi.')
        }}
      />

      <Card>
        <Card.Header><strong>Açık Faturalar (ödenmemiş / kısmi ödenmiş)</strong></Card.Header>
        <Card.Body className="p-0">
          {loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : (
            <Table responsive size="sm" className="mb-0">
              <thead>
                <tr>
                  <th>Cari</th>
                  <th>Tür</th>
                  <th>Seri/No</th>
                  <th>Fatura Tarihi</th>
                  <th>Vade</th>
                  <th className="text-end">Toplam</th>
                  <th className="text-end">Ödenen</th>
                  <th className="text-end">Kalan</th>
                </tr>
              </thead>
              <tbody>
                {list.map((inv) => (
                  <tr key={inv.id}>
                    <td>{inv.cashCari?.name || '-'}</td>
                    <td>{inv.type === 'SATIS' ? 'Satış' : 'Alış'}</td>
                    <td>{[inv.series, inv.number].filter(Boolean).join('/') || '-'}</td>
                    <td>{new Date(inv.invoiceDate).toLocaleDateString('tr-TR')}</td>
                    <td>{new Date(inv.dueDate).toLocaleDateString('tr-TR')}</td>
                    <td className="text-end">{formatMoney(inv.totalAmount)}</td>
                    <td className="text-end">{formatMoney(inv.paidAmount)}</td>
                    <td className="text-end fw-bold">{formatMoney(inv.remaining)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>
    </>
  )
}
