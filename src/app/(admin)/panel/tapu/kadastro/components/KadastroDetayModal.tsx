'use client'

import { useEffect, useRef, useState } from 'react'
import { Badge, Button, Col, Form, Modal, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  APPLIED: 'Başvuru Yapıldı',
  UNDER_REVIEW: 'İncelemede',
  APPROVED: 'Onaylandı',
  COMPLETED: 'Tamamlandı',
  REJECTED: 'Reddedildi',
  CANCELLED: 'İptal',
}

const DOC_TYPE_LABELS: Record<string, string> = {
  KADASTRO_TESPIT: 'Kadastro Tespit Tutanağı',
  OLCUM_KROKISI: 'Ölçüm Krokisi',
  IMAR_DURUM: 'İmar Durum Belgesi',
  HARITA_PROJESI: 'Harita Projesi',
  YOLA_TERK_PLANI: 'Yola Terk Planı',
  RESMI_YAZISMA: 'Resmi Yazışmalar',
  BELEDIYE_YAZISI: 'Belediye Yazısı',
  DIGER: 'Diğer',
}

const KALEM_LABELS: Record<string, string> = {
  HARITA_MUHENDISI: 'Harita Mühendisi Ücreti',
  KADASTRO_HARCI: 'Kadastro Harcı',
  BELEDIYE_HARCI: 'Belediye Harcı',
  OLCUM_MASRAFI: 'Ölçüm Masrafı',
  DIGER: 'Diğer',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Props = { cadastreId: string; onClose: () => void; onRefresh: () => void }

export default function KadastroDetayModal({ cadastreId, onClose, onRefresh }: Props) {
  const [detail, setDetail] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadDocType, setUploadDocType] = useState('KADASTRO_TESPIT')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([])
  const [expenseForm, setExpenseForm] = useState({ kalemTipi: 'HARITA_MUHENDISI', tutar: '', currency: 'TRY', odemeTarihi: '', odemeYontemi: '', accountId: '', notes: '' })
  const [addingExpense, setAddingExpense] = useState(false)
  const [finansaAktarId, setFinansaAktarId] = useState<string | null>(null)

  const loadDetail = () => {
    setLoading(true)
    fetch(`/api/tapu/kadastro/${cadastreId}`)
      .then((r) => r.json())
      .then((d) => !d.error && setDetail(d))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadDetail() }, [cadastreId])
  useEffect(() => { fetch('/api/finans/accounts').then((r) => r.json()).then((d) => setAccounts(Array.isArray(d) ? d : [])) }, [])

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') { toast.error('Sadece PDF.'); return }
    if (file.size > 20 * 1024 * 1024) { toast.error('Max 20MB.'); return }
    setUploading(true)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('docType', uploadDocType)
    fetch(`/api/tapu/kadastro/${cadastreId}/documents`, { method: 'POST', body: formData })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('PDF yüklendi.')
        loadDetail()
      })
      .catch((err) => toast.error(err?.message || 'Yükleme başarısız'))
      .finally(() => { setUploading(false); e.target.value = '' })
  }

  const addExpense = () => {
    const tutar = parseFloat(expenseForm.tutar)
    if (!tutar || tutar <= 0) return toast.error('Tutar giriniz')
    setAddingExpense(true)
    fetch(`/api/tapu/kadastro/${cadastreId}/expenses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kalemTipi: expenseForm.kalemTipi,
        tutar,
        currency: expenseForm.currency,
        odemeTarihi: expenseForm.odemeTarihi || null,
        odemeYontemi: expenseForm.odemeYontemi || null,
        accountId: expenseForm.accountId || null,
        notes: expenseForm.notes || null,
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Masraf eklendi.')
        setExpenseForm({ kalemTipi: 'HARITA_MUHENDISI', tutar: '', currency: 'TRY', odemeTarihi: '', odemeYontemi: '', accountId: '', notes: '' })
        loadDetail()
      })
      .catch((err) => toast.error(err?.message || 'Eklenemedi'))
      .finally(() => setAddingExpense(false))
  }

  const deleteExpense = (expenseId: string) => {
    if (!confirm('Masraf silinsin mi?')) return
    fetch(`/api/tapu/kadastro/${cadastreId}/expenses/${expenseId}`, { method: 'DELETE' })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Silindi')
        loadDetail()
        onRefresh()
      })
      .catch((err) => toast.error(err?.message || 'Silinemedi'))
  }

  const finansaAktar = (expenseId: string) => {
    setFinansaAktarId(expenseId)
    fetch(`/api/tapu/kadastro/${cadastreId}/expenses/${expenseId}/finansa-aktar`, { method: 'POST' })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Finansa aktarıldı.')
        loadDetail()
        onRefresh()
      })
      .catch((err) => toast.error(err?.message || 'Aktarılamadı'))
      .finally(() => setFinansaAktarId(null))
  }

  const totalExpense = detail?.expenses?.reduce((s: number, e: any) => s + (e.tutar || 0), 0) ?? 0

  return (
    <Modal show size="xl" onHide={onClose} scrollable>
      <Modal.Header closeButton><Modal.Title>Kadastro işlem detayı</Modal.Title></Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && !detail && <p className="text-danger">Kayıt bulunamadı.</p>}
        {!loading && detail && (
          <>
            <Row className="g-2 mb-3">
              <Col md={6}><strong>Taşınmaz:</strong> {detail.property?.title ?? '—'}</Col>
              <Col md={3}><strong>Durum:</strong> <Badge bg={detail.status === 'COMPLETED' ? 'success' : detail.status === 'REJECTED' ? 'danger' : 'secondary'}>{STATUS_LABELS[detail.status] ?? detail.status}</Badge></Col>
              <Col md={3}><strong>Risk:</strong> <Badge bg={detail.riskSkoru >= 40 ? 'danger' : detail.riskSkoru >= 20 ? 'warning' : 'success'}>{detail.riskSkoru}/100</Badge></Col>
              <Col md={3}><strong>İl/İlçe:</strong> {detail.il || '—'} / {detail.ilce || '—'}</Col>
              <Col md={3}><strong>Ada/Parsel:</strong> {detail.ada || '—'} / {detail.parsel || '—'}</Col>
              <Col md={3}><strong>Yüzölçümü:</strong> {detail.yuzolcumu ?? '—'}</Col>
              <Col md={3}><strong>Malik:</strong> {detail.malikCari?.name ?? '—'}</Col>
              <Col md={12}><strong>Risk Türleri:</strong> {Array.isArray(detail.riskTurleri) && detail.riskTurleri.length ? detail.riskTurleri.join(', ') : '—'}</Col>
            </Row>

            <h6 className="text-muted mb-2">PDF Belgeler</h6>
            <div className="mb-2 d-flex flex-wrap gap-2 align-items-center">
              <Form.Select size="sm" style={{ width: 'auto' }} value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value)}>
                {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
              <Button size="sm" variant="outline-primary" disabled={uploading} onClick={() => fileInputRef.current?.click()}>{uploading ? 'Yükleniyor...' : 'PDF Yükle'}</Button>
              <input ref={fileInputRef} type="file" accept="application/pdf" className="d-none" onChange={handleUpload} />
            </div>
            {detail.documents?.length > 0 ? (
              <Table size="sm"><thead><tr><th>Tür</th><th>Dosya</th><th>Versiyon</th><th></th></tr></thead><tbody>{detail.documents.filter((d: any) => d.isActiveVersion).map((d: any) => <tr key={d.id}><td>{DOC_TYPE_LABELS[d.docType] ?? d.docType}</td><td>{d.originalFileName}</td><td>v{d.versionNumber}</td><td><a href={`/api/tapu/kadastro-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a></td></tr>)}</tbody></Table>
            ) : <p className="text-muted small">Belge yok.</p>}

            <h6 className="text-muted mb-2">Masraf Kalemleri {totalExpense > 0 && `(Toplam: ${formatMoney(totalExpense)})`}</h6>
            <Row className="g-2 mb-2">
              <Col md={3}><Form.Select size="sm" value={expenseForm.kalemTipi} onChange={(e) => setExpenseForm((f) => ({ ...f, kalemTipi: e.target.value }))}>{Object.entries(KALEM_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></Col>
              <Col md={2}><Form.Control size="sm" type="number" step="0.01" placeholder="Tutar" value={expenseForm.tutar} onChange={(e) => setExpenseForm((f) => ({ ...f, tutar: e.target.value }))} /></Col>
              <Col md={1}><Form.Select size="sm" value={expenseForm.currency} onChange={(e) => setExpenseForm((f) => ({ ...f, currency: e.target.value }))}><option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option></Form.Select></Col>
              <Col md={2}><Form.Control size="sm" type="date" value={expenseForm.odemeTarihi} onChange={(e) => setExpenseForm((f) => ({ ...f, odemeTarihi: e.target.value }))} /></Col>
              <Col md={2}><Form.Select size="sm" value={expenseForm.accountId} onChange={(e) => setExpenseForm((f) => ({ ...f, accountId: e.target.value }))}><option value="">Hesap seçin</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Form.Select></Col>
              <Col md={2}><Button size="sm" variant="primary" disabled={addingExpense} onClick={addExpense}>Ekle</Button></Col>
            </Row>
            {detail.expenses?.length > 0 ? (
              <Table size="sm"><thead><tr><th>Kalem</th><th>Tutar</th><th>Tarih</th><th>Hesap</th><th>Finans</th><th></th></tr></thead><tbody>{detail.expenses.map((e: any) => <tr key={e.id}><td>{KALEM_LABELS[e.kalemTipi] ?? e.kalemTipi}</td><td>{formatMoney(e.tutar, e.currency)}</td><td>{e.odemeTarihi ? new Date(e.odemeTarihi).toLocaleDateString('tr-TR') : '—'}</td><td>{e.account?.name ?? '—'}</td><td>{e.linkedTransactionId ? <a href={`/panel/finans/kasa?tx=${e.linkedTransactionId}`} target="_blank" rel="noopener noreferrer">Fiş</a> : e.accountId ? <Button size="sm" variant="outline-success" onClick={() => finansaAktar(e.id)} disabled={!!finansaAktarId}>{finansaAktarId === e.id ? '...' : 'Finansa aktar'}</Button> : '—'}</td><td><Button size="sm" variant="outline-danger" onClick={() => deleteExpense(e.id)}>Sil</Button></td></tr>)}</tbody></Table>
            ) : <p className="text-muted small">Masraf yok.</p>}
          </>
        )}
      </Modal.Body>
      <Modal.Footer><Button variant="secondary" onClick={onClose}>Kapat</Button></Modal.Footer>
    </Modal>
  )
}
