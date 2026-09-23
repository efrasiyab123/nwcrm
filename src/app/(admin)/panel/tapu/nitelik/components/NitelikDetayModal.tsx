'use client'

import { useState, useEffect, useRef } from 'react'
import { Modal, Button, Table, Badge, Form, Row, Col } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  REQUESTED: 'Talep açıldı',
  DOCS_PENDING: 'Evrak bekleniyor',
  SUBMITTED: 'Kuruma verildi',
  IN_PROGRESS: 'İncelemede',
  APPROVED: 'Onaylandı',
  COMPLETED: 'Tamamlandı',
  REJECTED: 'Reddedildi',
  CANCELLED: 'İptal',
}
const ISLEM_TURU_LABELS: Record<string, string> = {
  CINS_TASHIHI: 'Cins Tashihi',
  KAT_IRTIFAKI: 'Kat İrtifakı Kurulumu',
  KAT_MULKIYETI: 'Kat Mülkiyetine Geçiş',
  IFRAZ: 'İfraz',
  TEVHID: 'Tevhid',
  BAGIMSIZ_BOLUM: 'Bağımsız Bölüm Değişikliği',
  IMAR_DURUMU: 'İmar Durumu Değişikliği',
  ADRES_GUNCELLEME: 'Adres / Mahalle Güncelleme',
  DIGER: 'Diğer',
}
const DOC_TYPE_LABELS: Record<string, string> = {
  BASVURU_FORMU: 'Başvuru formu',
  TAPU_YAZISMA: 'Tapu yazışması / karar',
  IMAR_BELGESI: 'İmar belgesi',
  MIMARI_PROJE: 'Mimari proje / ruhsat / iskan',
  HARC_DEKONTU: 'Harç dekontu',
  VEKALETNAME: 'Vekaletname',
  DIGER: 'Diğer',
}
const KALEM_TIPI_LABELS: Record<string, string> = {
  TAPU_HARCI: 'Tapu harcı',
  DONER_SERMAYE: 'Döner sermaye',
  KADASTRO: 'Kadastro / ölçüm',
  BELEDIYE_HARCI: 'Belediye harcı',
  NOTER: 'Noter masrafı',
  DANISMANLIK: 'Danışmanlık / hizmet bedeli',
  DIGER: 'Diğer',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Doc = { id: string; docType: string; originalFileName: string; fileSize: number; versionNumber: number; isActiveVersion: boolean; uploadedAt: string }
const DEGISEN_ALAN_LABELS: Record<string, string> = {
  nitelik_cins: 'Nitelik/cins',
  parsel_ada: 'Parsel/ada',
  bagimsiz_bolum: 'Bağımsız bölüm sayısı',
  m2: 'm² (brüt/net)',
  kat: 'Kat bilgisi',
  tapu_turu: 'Tapu türü (irtifak/mülkiyet)',
  adres: 'Adres',
  diger: 'Diğer',
}

type Expense = {
  id: string
  kalemTipi: string
  tutar: number
  currency: string
  odemeTarihi: string | null
  odemeYontemi: string | null
  accountId: string | null
  account: { id: string; name: string } | null
  linkedTransactionId: string | null
  dekontDocumentId: string | null
  notes: string | null
}
type Detail = {
  id: string
  propertyId: string
  islemTuru: string
  status: string
  basvuruTarihi: string | null
  hedefTamamlanmaTarihi: string | null
  sonucTarihi: string | null
  assignedUserId: string | null
  notes: string | null
  eskiNitelik: string | null
  yeniNitelik: string | null
  degisenAlanlar: string[] | null
  kurum: string | null
  dosyaNo: string | null
  islemYapanKisi: string | null
  takipLinki: string | null
  property: { id: string; title: string; address: string | null }
  assignedUser: { id: string; firstName: string | null; lastName: string | null } | null
  documents: Doc[]
  expenses: Expense[]
}

type Props = { changeId: string; onClose: () => void; onRefresh: () => void }

export default function NitelikDetayModal({ changeId, onClose, onRefresh }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadDocType, setUploadDocType] = useState('BASVURU_FORMU')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([])
  const [expenseForm, setExpenseForm] = useState({ kalemTipi: 'TAPU_HARCI', tutar: '', currency: 'TRY', odemeTarihi: '', odemeYontemi: '', accountId: '', dekontDocumentId: '', notes: '' })
  const [addingExpense, setAddingExpense] = useState(false)
  const [finansaAktarId, setFinansaAktarId] = useState<string | null>(null)

  const loadDetail = () => {
    setLoading(true)
    fetch(`/api/tapu/nitelik-degisiklik/${changeId}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setDetail(d)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadDetail() }, [changeId])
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
    fetch(`/api/tapu/nitelik-degisiklik/${changeId}/documents`, { method: 'POST', body: formData })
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
    if (!tutar || tutar <= 0) { toast.error('Tutar giriniz'); return }
    setAddingExpense(true)
    fetch(`/api/tapu/nitelik-degisiklik/${changeId}/expenses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kalemTipi: expenseForm.kalemTipi,
        tutar: tutar,
        currency: expenseForm.currency || 'TRY',
        odemeTarihi: expenseForm.odemeTarihi || null,
        odemeYontemi: expenseForm.odemeYontemi || null,
        accountId: expenseForm.accountId || null,
        dekontDocumentId: expenseForm.dekontDocumentId || null,
        notes: expenseForm.notes || null,
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Masraf eklendi.')
        setExpenseForm({ kalemTipi: 'TAPU_HARCI', tutar: '', currency: 'TRY', odemeTarihi: '', odemeYontemi: '', accountId: '', dekontDocumentId: '', notes: '' })
        loadDetail()
      })
      .catch((err) => toast.error(err?.message || 'Eklenemedi'))
      .finally(() => setAddingExpense(false))
  }

  const finansaAktar = (expenseId: string) => {
    setFinansaAktarId(expenseId)
    fetch(`/api/tapu/nitelik-degisiklik/${changeId}/expenses/${expenseId}/finansa-aktar`, { method: 'POST' })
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

  const deleteExpense = (expenseId: string) => {
    if (!confirm('Bu masraf kaydını silmek istediğinize emin misiniz?')) return
    fetch(`/api/tapu/nitelik-degisiklik/${changeId}/expenses/${expenseId}`, { method: 'DELETE' })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Masraf silindi.')
        loadDetail()
        onRefresh()
      })
      .catch((err) => toast.error(err?.message || 'Silinemedi'))
  }

  const totalExpense = detail?.expenses?.reduce((s, e) => s + e.tutar, 0) ?? 0

  return (
    <Modal show size="xl" onHide={onClose} scrollable>
      <Modal.Header closeButton>
        <Modal.Title>Nitelik değişikliği detayı</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && !detail && <p className="text-danger">Kayıt bulunamadı.</p>}
        {!loading && detail && (
          <>
            <h6 className="text-muted mb-2">Temel</h6>
            <Row className="g-2 mb-3">
              <Col md={6}><strong>Taşınmaz:</strong> {detail.property?.title ?? '—'}</Col>
              <Col md={3}><strong>İşlem türü:</strong> {ISLEM_TURU_LABELS[detail.islemTuru] ?? detail.islemTuru}</Col>
              <Col md={3}><strong>Durum:</strong> <Badge bg={detail.status === 'COMPLETED' ? 'success' : detail.status === 'REJECTED' || detail.status === 'CANCELLED' ? 'danger' : 'secondary'}>{STATUS_LABELS[detail.status] ?? detail.status}</Badge></Col>
              <Col md={4}><strong>Başvuru:</strong> {detail.basvuruTarihi ? new Date(detail.basvuruTarihi).toLocaleDateString('tr-TR') : '—'}</Col>
              <Col md={4}><strong>Hedef tamamlanma:</strong> {detail.hedefTamamlanmaTarihi ? new Date(detail.hedefTamamlanmaTarihi).toLocaleDateString('tr-TR') : '—'}</Col>
              <Col md={4}><strong>Sonuç:</strong> {detail.sonucTarihi ? new Date(detail.sonucTarihi).toLocaleDateString('tr-TR') : '—'}</Col>
              <Col md={6}><strong>Sorumlu:</strong> {detail.assignedUser ? [detail.assignedUser.firstName, detail.assignedUser.lastName].filter(Boolean).join(' ') : '—'}</Col>
            </Row>
            {detail.notes && <p><strong>Notlar:</strong> {detail.notes}</p>}

            <h6 className="text-muted mb-2">Nitelik (Eski → Yeni)</h6>
            {detail.degisenAlanlar?.length ? (
              <p className="small text-muted mb-2">
                <strong>Değişiklik özeti:</strong> {detail.degisenAlanlar.map((k) => DEGISEN_ALAN_LABELS[k] ?? k).join(', ')}
              </p>
            ) : null}
            <Row className="g-2 mb-3">
              <Col md={6}><strong>Eski nitelik:</strong><pre className="small bg-light p-2 mb-0">{detail.eskiNitelik || '—'}</pre></Col>
              <Col md={6}><strong>Yeni nitelik:</strong><pre className="small bg-light p-2 mb-0">{detail.yeniNitelik || '—'}</pre></Col>
              {detail.degisenAlanlar?.length ? <Col md={12}><strong>Değişen alanlar:</strong> {detail.degisenAlanlar.map((k) => DEGISEN_ALAN_LABELS[k] ?? k).join(', ')}</Col> : null}
            </Row>

            <h6 className="text-muted mb-2">Kurum / dosya</h6>
            <Row className="g-2 mb-3">
              <Col md={6}><strong>Kurum:</strong> {detail.kurum || '—'}</Col>
              <Col md={6}><strong>Dosya no:</strong> {detail.dosyaNo || '—'}</Col>
              <Col md={6}><strong>İşlem yapan:</strong> {detail.islemYapanKisi || '—'}</Col>
              <Col md={6}>{detail.takipLinki ? <a href={detail.takipLinki} target="_blank" rel="noopener noreferrer">Takip linki</a> : null}</Col>
            </Row>

            <h6 className="text-muted mb-2">PDF belgeler</h6>
            <div className="mb-2 d-flex flex-wrap align-items-center gap-2">
              <Form.Select size="sm" style={{ width: 'auto' }} value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value)}>
                {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
              <Button size="sm" variant="outline-primary" disabled={uploading} onClick={() => fileInputRef.current?.click()}>{uploading ? 'Yükleniyor...' : 'PDF yükle'}</Button>
              <input ref={fileInputRef} type="file" accept="application/pdf" className="d-none" onChange={handleUpload} />
            </div>
            {detail.documents?.length > 0 ? (
              <Table size="sm">
                <thead><tr><th>Tür</th><th>Dosya</th><th>Versiyon</th><th></th></tr></thead>
                <tbody>
                  {detail.documents.filter((d) => d.isActiveVersion).map((d) => (
                    <tr key={d.id}>
                      <td>{DOC_TYPE_LABELS[d.docType] ?? d.docType}</td>
                      <td>{d.originalFileName}</td>
                      <td>v{d.versionNumber}</td>
                      <td><a href={`/api/tapu/nitelik-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : <p className="text-muted small">Henüz belge yok. Yukarıdan PDF yükleyebilirsiniz.</p>}

            <h6 className="text-muted mb-2">Masraf kalemleri {totalExpense > 0 && `(Toplam: ${formatMoney(totalExpense)})`}</h6>
            <Row className="g-2 mb-2">
              <Col md={2}>
                <Form.Select size="sm" value={expenseForm.kalemTipi} onChange={(e) => setExpenseForm((f) => ({ ...f, kalemTipi: e.target.value }))}>
                  {Object.entries(KALEM_TIPI_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Form.Select>
              </Col>
              <Col md={2}><Form.Control size="sm" type="number" step="0.01" placeholder="Tutar" value={expenseForm.tutar} onChange={(e) => setExpenseForm((f) => ({ ...f, tutar: e.target.value }))} /></Col>
              <Col md={1}><Form.Select size="sm" value={expenseForm.currency} onChange={(e) => setExpenseForm((f) => ({ ...f, currency: e.target.value }))}><option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option></Form.Select></Col>
              <Col md={2}><Form.Control size="sm" type="date" value={expenseForm.odemeTarihi} onChange={(e) => setExpenseForm((f) => ({ ...f, odemeTarihi: e.target.value }))} /></Col>
              <Col md={2}><Form.Select size="sm" value={expenseForm.odemeYontemi} onChange={(e) => setExpenseForm((f) => ({ ...f, odemeYontemi: e.target.value }))}><option value="">—</option><option value="nakit">Nakit</option><option value="havale">Havale</option></Form.Select></Col>
              <Col md={2}><Form.Select size="sm" value={expenseForm.accountId} onChange={(e) => setExpenseForm((f) => ({ ...f, accountId: e.target.value }))}><option value="">Hesap seçin</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Form.Select></Col>
              <Col md={2}><Form.Select size="sm" value={expenseForm.dekontDocumentId} onChange={(e) => setExpenseForm((f) => ({ ...f, dekontDocumentId: e.target.value }))}><option value="">Dekont (opsiyonel)</option>{(detail.documents || []).filter((d) => d.isActiveVersion).map((d) => <option key={d.id} value={d.id}>{DOC_TYPE_LABELS[d.docType] ?? d.docType} – {d.originalFileName}</option>)}</Form.Select></Col>
              <Col md={1}><Button size="sm" variant="primary" disabled={addingExpense} onClick={addExpense}>Ekle</Button></Col>
            </Row>
            {detail.expenses?.length > 0 ? (
              <Table size="sm">
                <thead><tr><th>Kalem</th><th>Tutar</th><th>Tarih</th><th>Yöntem</th><th>Hesap</th><th>Finans</th><th></th></tr></thead>
                <tbody>
                  {detail.expenses.map((e) => (
                    <tr key={e.id}>
                      <td>{KALEM_TIPI_LABELS[e.kalemTipi] ?? e.kalemTipi}</td>
                      <td>{formatMoney(e.tutar, e.currency)}</td>
                      <td>{e.odemeTarihi ? new Date(e.odemeTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>{e.odemeYontemi ?? '—'}</td>
                      <td>{e.account?.name ?? '—'}</td>
                      <td>
                        {e.linkedTransactionId ? <a href={`/panel/finans/kasa?tx=${e.linkedTransactionId}`} target="_blank" rel="noopener noreferrer">Fiş</a> : e.accountId ? <Button size="sm" variant="outline-success" disabled={!!finansaAktarId} onClick={() => finansaAktar(e.id)}>{finansaAktarId === e.id ? '...' : 'Finansa aktar'}</Button> : '—'}
                      </td>
                      <td><Button size="sm" variant="outline-danger" onClick={() => deleteExpense(e.id)}>Sil</Button></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : <p className="text-muted small">Henüz masraf kaydı yok.</p>}
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>Kapat</Button>
      </Modal.Footer>
    </Modal>
  )
}
