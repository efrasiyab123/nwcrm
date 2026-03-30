'use client'

import { useEffect, useState } from 'react'
import { Card, Table, Button, Form, Row, Col, Modal, InputGroup, Badge } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../components/AddCariModal'

type Cari = {
  id: string
  name: string
  type: string
  vknTckn: string | null
  vergiDairesi: string | null
  address: string | null
  phone: string | null
  email: string | null
  status: string
  riskLimit: number | null
  defaultCurrency: string | null
  iban: string | null
  defaultDueDays: number | null
}

const TIP_LABEL: Record<string, string> = {
  Musteri: 'Müşteri',
  Tedarikci: 'Tedarikçi',
  Personel: 'Personel',
  ResmiKurum: 'Resmi Kurum',
  Diger: 'Diğer',
}
const DURUM_LABEL: Record<string, string> = {
  ACTIVE: 'Aktif',
  BLOCKED: 'Bloke',
  LEGAL_PROCESS: 'Hukuki Süreç',
  BLACKLISTED: 'Kara Liste',
}

type Props = { onNavigateToEkstre?: (cariId: string) => void }
export default function CariListView({ onNavigateToEkstre }: Props) {
  const [list, setList] = useState<Cari[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [filterType, setFilterType] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  const load = () => {
    setLoading(true)
    fetch('/api/finans/caris')
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false))
  }
  useEffect(() => load(), [])

  const filtered = list.filter((c) => {
    if (filterType && c.type !== filterType) return false
    if (filterStatus && c.status !== filterStatus) return false
    return true
  })

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <Row className="g-2 align-items-center">
            <Col md={3}>
              <Form.Select size="sm" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                <option value="">Tüm tipler</option>
                {Object.entries(TIP_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Select size="sm" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="">Tüm durumlar</option>
                {Object.entries(DURUM_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Form.Select>
            </Col>
            <Col>
              <Button size="sm" variant="primary" onClick={() => setShowAdd(true)}>+ Yeni cari</Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : (
            <Table responsive size="sm" className="mb-0">
              <thead>
                <tr>
                  <th>Ünvan / Ad</th>
                  <th>Tip</th>
                  <th>VKN/TCKN</th>
                  <th>Vergi Dairesi</th>
                  <th>Durum</th>
                  <th>Risk Limiti</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{TIP_LABEL[c.type] || c.type}</td>
                    <td>{c.vknTckn || '-'}</td>
                    <td>{c.vergiDairesi || '-'}</td>
                    <td>
                      <Badge bg={c.status === 'ACTIVE' ? 'success' : 'secondary'}>
                        {DURUM_LABEL[c.status] || c.status}
                      </Badge>
                    </td>
                    <td>{c.riskLimit != null ? new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(c.riskLimit) : '-'}</td>
                    <td>
                      {onNavigateToEkstre && (
                      <Button size="sm" variant="outline-secondary" onClick={() => onNavigateToEkstre(c.id)}>Ekstre</Button>
                    )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      <AddCariModal
        show={showAdd}
        onHide={() => setShowAdd(false)}
        onSuccess={() => {
          load()
          setShowAdd(false)
          toast.success('Cari eklendi.')
        }}
      />
    </>
  )
}
