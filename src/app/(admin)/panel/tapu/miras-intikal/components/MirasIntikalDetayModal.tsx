'use client'

import { useState, useEffect, useRef } from 'react'
import { Modal, Button, Table, Badge, Form, Row, Col, Nav, Tab } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  DEATH_RECORDED: 'Ölüm kaydedildi',
  VERASET_PENDING: 'Veraset ilamı bekleniyor',
  VERASET_COMPLETED: 'Veraset ilamı alındı',
  TAX_DECLARED: 'Vergi beyanı yapıldı',
  TAX_PAID: 'Vergi ödendi',
  TAPU_PENDING: 'Tapu bekleniyor',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal',
}
const DOC_TYPE_LABELS: Record<string, string> = {
  OLUM_BELGESI: 'Ölüm belgesi',
  VERASET_ILAMI: 'Veraset ilamı',
  VERGI_BEYANNAMESI: 'Vergi beyannamesi',
  VERGI_TAHAKKUK: 'Vergi tahakkuk fişi',
  ODEME_DEKONTU: 'Ödeme dekontu',
  TAPU_DEVIR: 'Tapu devir belgesi',
  NOTER_VEKALETNAME: 'Noter vekaletname',
  DIGER: 'Diğer',
}
const YAKINLIK_LABELS: Record<string, string> = {
  es: 'Eş',
  cocuk: 'Çocuk',
  anne: 'Anne',
  baba: 'Baba',
  kardes: 'Kardeş',
  diger: 'Diğer',
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Doc = { id: string; docType: string; originalFileName: string; versionNumber: number; isActiveVersion: boolean }
type Heir = { id: string; cashCariId: string; mirasPayi: number; tckn: string | null; yakinlikDerecesi: string | null; cashCari: { id: string; name: string }; vekilCari: { id: string; name: string } | null }
type Installment = { id: string; installmentNo: number; dueDate: string; amount: number; paidAmount: number; paidAt: string | null; linkedTransactionId: string | null }
type Detail = {
  id: string
  propertyId: string
  deceasedCariId: string
  deathDate: string
  status: string
  processStartDate: string | null
  assignedUserId: string | null
  notes: string | null
  adliyeBasvuruTarihi: string | null
  adliyeDosyaNo: string | null
  adliyeSonucTarihi: string | null
  adliyeDurum: string | null
  noterVarMi: boolean
  noterVekaletDuzenlendiMi: boolean
  noterTarih: string | null
  vergiBeyanTarihi: string | null
  vergiBeyanYili: number | null
  vergiMatrah: number | null
  vergiTahakkuk: number | null
  vergiTaksitSayisi: number | null
  vergiOdemeDurumu: string | null
  belediyeBeyanTarihi: string | null
  belediyeYeniMalikBildirimi: string | null
  belediyeHarc: number | null
  tapuBasvuruTarihi: string | null
  tapuRandevuTarihi: string | null
  tapuTamamlanmaTarihi: string | null
  tapuYeniMalikKaydi: string | null
  malikGuncellendiAt: string | null
  property: { id: string; title: string; ownerName: string | null }
  deceasedCari: { id: string; name: string }
  assignedUser: { id: string; firstName: string | null; lastName: string | null } | null
  heirs: Heir[]
  documents: Doc[]
  taxInstallments: Installment[]
}

type Props = {
  inheritanceId: string
  onClose: () => void
  onRefresh: () => void
  caris: { id: string; name: string }[]
  onOpenAddCari?: () => void
  newCariIdForHeir?: string | null
  onConsumeNewCariForHeir?: () => void
}

export default function MirasIntikalDetayModal({ inheritanceId, onClose, onRefresh, caris, onOpenAddCari, newCariIdForHeir, onConsumeNewCariForHeir }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('kurum')
  const [uploading, setUploading] = useState(false)
  const [uploadDocType, setUploadDocType] = useState('OLUM_BELGESI')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [heirForm, setHeirForm] = useState({ cashCariId: '', mirasPayi: '', tckn: '', yakinlikDerecesi: 'diger', vekilCariId: '' })
  const [addingHeir, setAddingHeir] = useState(false)
  const [taxForm, setTaxForm] = useState({ installmentNo: '', dueDate: '', amount: '', paidAmount: '0', notes: '' })
  const [addingTax, setAddingTax] = useState(false)
  const [taxAccountId, setTaxAccountId] = useState('')
  const [finansaAktarInstId, setFinansaAktarInstId] = useState<string | null>(null)
  const [savingKurum, setSavingKurum] = useState(false)
  const [malikUpdating, setMalikUpdating] = useState(false)
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([])

  const loadDetail = () => {
    setLoading(true)
    fetch(`/api/tapu/miras-intikal/${inheritanceId}`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setDetail(d) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadDetail() }, [inheritanceId])
  useEffect(() => { fetch('/api/finans/accounts').then((r) => r.json()).then((d) => setAccounts(Array.isArray(d) ? d : [])) }, [])

  useEffect(() => {
    if (newCariIdForHeir && onConsumeNewCariForHeir) {
      setHeirForm((f) => ({ ...f, cashCariId: newCariIdForHeir }))
      onConsumeNewCariForHeir()
    }
  }, [newCariIdForHeir, onConsumeNewCariForHeir])

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') { toast.error('Sadece PDF.'); return }
    setUploading(true)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('docType', uploadDocType)
    fetch(`/api/tapu/miras-intikal/${inheritanceId}/documents`, { method: 'POST', body: formData })
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); toast.success('PDF yüklendi.'); loadDetail() })
      .catch((err) => toast.error(err?.message || 'Yükleme başarısız'))
      .finally(() => { setUploading(false); e.target.value = '' })
  }

  const addHeir = () => {
    if (!heirForm.cashCariId || heirForm.mirasPayi === '') { toast.error('Mirasçı cari ve miras payı giriniz'); return }
    const pay = parseFloat(heirForm.mirasPayi)
    if (pay < 0 || pay > 100) { toast.error('Miras payı 0-100 arası olmalı'); return }
    setAddingHeir(true)
    fetch(`/api/tapu/miras-intikal/${inheritanceId}/heirs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cashCariId: heirForm.cashCariId,
        mirasPayi: pay,
        tckn: heirForm.tckn || null,
        yakinlikDerecesi: heirForm.yakinlikDerecesi,
        vekilCariId: heirForm.vekilCariId || null,
      }),
    })
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); toast.success('Mirasçı eklendi.'); setHeirForm({ cashCariId: '', mirasPayi: '', tckn: '', yakinlikDerecesi: 'diger', vekilCariId: '' }); loadDetail() })
      .catch((err) => toast.error(err?.message || 'Eklenemedi'))
      .finally(() => setAddingHeir(false))
  }

  const deleteHeir = (heirId: string) => {
    if (!confirm('Bu mirasçıyı silmek istediğinize emin misiniz?')) return
    fetch(`/api/tapu/miras-intikal/${inheritanceId}/heirs/${heirId}`, { method: 'DELETE' })
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); toast.success('Silindi.'); loadDetail(); onRefresh() })
      .catch((err) => toast.error(err?.message || 'Silinemedi'))
  }

  const addTaxInstallment = () => {
    if (taxForm.installmentNo === '' || taxForm.amount === '') { toast.error('Taksit no ve tutar giriniz'); return }
    setAddingTax(true)
    fetch(`/api/tapu/miras-intikal/${inheritanceId}/tax-installments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        installmentNo: Number(taxForm.installmentNo),
        dueDate: taxForm.dueDate || new Date().toISOString().slice(0, 10),
        amount: Number(taxForm.amount),
        paidAmount: Number(taxForm.paidAmount) || 0,
        notes: taxForm.notes || null,
      }),
    })
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); toast.success('Taksit eklendi.'); setTaxForm({ installmentNo: '', dueDate: '', amount: '', paidAmount: '0', notes: '' }); loadDetail() })
      .catch((err) => toast.error(err?.message || 'Eklenemedi'))
      .finally(() => setAddingTax(false))
  }

  const deleteTaxInstallment = (installmentId: string) => {
    if (!confirm('Bu taksiti silmek istediğinize emin misiniz?')) return
    fetch(`/api/tapu/miras-intikal/${inheritanceId}/tax-installments/${installmentId}`, { method: 'DELETE' })
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); toast.success('Silindi.'); loadDetail() })
      .catch((err) => toast.error(err?.message || 'Silinemedi'))
  }

  const taxFinansaAktar = (installmentId: string) => {
    if (!taxAccountId) { toast.error('Ödeme hesabı seçin'); return }
    setFinansaAktarInstId(installmentId)
    fetch(`/api/tapu/miras-intikal/${inheritanceId}/tax-installments/${installmentId}/finansa-aktar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId: taxAccountId }),
    })
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); toast.success('Finansa aktarıldı.'); loadDetail(); onRefresh() })
      .catch((err) => toast.error(err?.message || 'Aktarılamadı'))
      .finally(() => setFinansaAktarInstId(null))
  }

  const saveKurum = (patch: Record<string, unknown>) => {
    setSavingKurum(true)
    fetch(`/api/tapu/miras-intikal/${inheritanceId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) })
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); toast.success('Güncellendi.'); loadDetail() })
      .catch((err) => toast.error(err?.message || 'Güncellenemedi'))
      .finally(() => setSavingKurum(false))
  }

  const malikGuncelle = () => {
    if (!confirm('Taşınmaz malik bilgisi mirasçıların adlarıyla güncellenecek. Onaylıyor musunuz?')) return
    setMalikUpdating(true)
    fetch(`/api/tapu/miras-intikal/${inheritanceId}/malik-guncelle`, { method: 'POST' })
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); toast.success('Malik güncellendi.'); loadDetail(); onRefresh() })
      .catch((err) => toast.error(err?.message || 'Güncellenemedi'))
      .finally(() => setMalikUpdating(false))
  }

  if (!detail && !loading) return null

  return (
    <Modal show size="xl" onHide={onClose} scrollable>
      <Modal.Header closeButton>
        <Modal.Title>İntikal süreci detayı</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && detail && (
          <>
            <div className="mb-3">
              <strong>{detail.property?.title}</strong> — Vefat eden: {detail.deceasedCari?.name} · <Badge bg={detail.status === 'COMPLETED' ? 'success' : detail.status === 'CANCELLED' ? 'danger' : 'secondary'}>{STATUS_LABELS[detail.status] ?? detail.status}</Badge>
            </div>

            <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'kurum')}>
              <Nav variant="tabs">
                <Nav.Item><Nav.Link eventKey="kurum">Kurum süreçleri</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="heirs">Mirasçılar</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="documents">Belgeler</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="tax">Vergi taksitleri</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="malik">Malik güncelle</Nav.Link></Nav.Item>
              </Nav>
              <Tab.Content className="pt-3">
                <Tab.Pane eventKey="kurum">
                  <KurumForm detail={detail} saving={savingKurum} onSave={saveKurum} />
                </Tab.Pane>
                <Tab.Pane eventKey="heirs">
                  <h6>Mirasçılar</h6>
                  <p className="small text-muted">Mirasçılar cari sisteminden seçilir veya yeni cari oluşturulur.</p>
                  <Row className="g-2 mb-2">
                    <Col md={3}>
                      <div className="d-flex gap-1">
                        <Form.Select size="sm" value={heirForm.cashCariId} onChange={(e) => setHeirForm((f) => ({ ...f, cashCariId: e.target.value }))} className="flex-grow-1"><option value="">Cari seçin</option>{caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Form.Select>
                        {onOpenAddCari && <Button type="button" variant="outline-secondary" size="sm" onClick={onOpenAddCari} title="Yeni cari ekle">+ Cari</Button>}
                      </div>
                    </Col>
                    <Col md={2}><Form.Control size="sm" type="number" min={0} max={100} step={0.01} placeholder="Pay %" value={heirForm.mirasPayi} onChange={(e) => setHeirForm((f) => ({ ...f, mirasPayi: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control size="sm" placeholder="TCKN" value={heirForm.tckn} onChange={(e) => setHeirForm((f) => ({ ...f, tckn: e.target.value }))} /></Col>
                    <Col md={2}><Form.Select size="sm" value={heirForm.yakinlikDerecesi} onChange={(e) => setHeirForm((f) => ({ ...f, yakinlikDerecesi: e.target.value }))}>{Object.entries(YAKINLIK_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></Col>
                    <Col md={2}><Form.Select size="sm" value={heirForm.vekilCariId} onChange={(e) => setHeirForm((f) => ({ ...f, vekilCariId: e.target.value }))}><option value="">Vekil</option>{caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Form.Select></Col>
                    <Col md={1}><Button size="sm" variant="primary" disabled={addingHeir} onClick={addHeir}>Ekle</Button></Col>
                  </Row>
                  {detail.heirs?.length > 0 ? (
                    <Table size="sm"><thead><tr><th>Mirasçı</th><th>Pay %</th><th>Yakınlık</th><th>Vekil</th><th></th></tr></thead>
                      <tbody>{detail.heirs.map((h) => (<tr key={h.id}><td>{h.cashCari?.name}</td><td>%{h.mirasPayi}</td><td>{YAKINLIK_LABELS[h.yakinlikDerecesi ?? ''] ?? h.yakinlikDerecesi}</td><td>{h.vekilCari?.name ?? '—'}</td><td><Button size="sm" variant="outline-danger" onClick={() => deleteHeir(h.id)}>Sil</Button></td></tr>))}</tbody></Table>
                  ) : <p className="text-muted small">Mirasçı ekleyin.</p>}
                </Tab.Pane>
                <Tab.Pane eventKey="documents">
                  <h6>PDF belgeler</h6>
                  <div className="mb-2 d-flex flex-wrap gap-2">
                    <Form.Select size="sm" style={{ width: 'auto' }} value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value)}>{Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select>
                    <Button size="sm" variant="outline-primary" disabled={uploading} onClick={() => fileInputRef.current?.click()}>{uploading ? 'Yükleniyor...' : 'PDF yükle'}</Button>
                    <input ref={fileInputRef} type="file" accept="application/pdf" className="d-none" onChange={handleUpload} />
                  </div>
                  {detail.documents?.filter((d) => d.isActiveVersion).length > 0 ? (
                    <Table size="sm"><thead><tr><th>Tür</th><th>Dosya</th><th>v</th><th></th></tr></thead>
                      <tbody>{detail.documents.filter((d) => d.isActiveVersion).map((d) => (<tr key={d.id}><td>{DOC_TYPE_LABELS[d.docType] ?? d.docType}</td><td>{d.originalFileName}</td><td>{d.versionNumber}</td><td><a href={`/api/tapu/miras-intikal-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a></td></tr>))}</tbody></Table>
                  ) : <p className="text-muted small">Henüz belge yok.</p>}
                </Tab.Pane>
                <Tab.Pane eventKey="tax">
                  <h6>Vergi taksitleri (Veraset ve İntikal Vergisi)</h6>
                  <p className="small text-muted">Ödeme yapıldığında &quot;Finansa aktar&quot; ile gider fişi oluşturulur; linked_transaction_id kaydedilir.</p>
                  <Row className="g-2 mb-2">
                    <Col md={1}><Form.Control size="sm" type="number" placeholder="No" value={taxForm.installmentNo} onChange={(e) => setTaxForm((f) => ({ ...f, installmentNo: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control size="sm" type="date" value={taxForm.dueDate} onChange={(e) => setTaxForm((f) => ({ ...f, dueDate: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control size="sm" type="number" step="0.01" placeholder="Tutar" value={taxForm.amount} onChange={(e) => setTaxForm((f) => ({ ...f, amount: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control size="sm" type="number" step="0.01" placeholder="Ödenen" value={taxForm.paidAmount} onChange={(e) => setTaxForm((f) => ({ ...f, paidAmount: e.target.value }))} /></Col>
                    <Col md={1}><Button size="sm" variant="primary" disabled={addingTax} onClick={addTaxInstallment}>Ekle</Button></Col>
                  </Row>
                  {detail.taxInstallments?.length > 0 ? (
                    <>
                      <div className="mb-2"><Form.Select size="sm" style={{ width: 'auto' }} value={taxAccountId} onChange={(e) => setTaxAccountId(e.target.value)}><option value="">Ödeme hesabı (Finansa aktar için)</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Form.Select></div>
                      <Table size="sm"><thead><tr><th>No</th><th>Vade</th><th>Tutar</th><th>Ödenen</th><th>Finans</th><th></th></tr></thead>
                        <tbody>{detail.taxInstallments.map((t) => {
                          const remaining = Math.max(0, t.amount - t.paidAmount)
                          return (<tr key={t.id}><td>{t.installmentNo}</td><td>{t.dueDate ? new Date(t.dueDate).toLocaleDateString('tr-TR') : '—'}</td><td>{formatMoney(t.amount)}</td><td>{formatMoney(t.paidAmount)}</td><td>{t.linkedTransactionId ? <a href={`/panel/finans/kasa?tx=${t.linkedTransactionId}`} target="_blank" rel="noopener noreferrer">Fiş</a> : remaining > 0 ? <Button size="sm" variant="outline-success" disabled={!taxAccountId || !!finansaAktarInstId} onClick={() => taxFinansaAktar(t.id)}>{finansaAktarInstId === t.id ? '...' : 'Finansa aktar'}</Button> : '—'}</td><td><Button size="sm" variant="outline-danger" onClick={() => deleteTaxInstallment(t.id)}>Sil</Button></td></tr>)
                        })}</tbody></Table>
                    </>
                  ) : <p className="text-muted small">Taksit ekleyin.</p>}
                </Tab.Pane>
                <Tab.Pane eventKey="malik">
                  <h6>Taşınmaz malik güncelleme</h6>
                  <p className="small text-muted">Tapu tamamlandığında taşınmazın malik bilgisi mirasçı listesine göre güncellenir. Sadece tamamlanmış ve henüz güncellenmemiş kayıtlar için kullanılır.</p>
                  <p><strong>Mevcut malik (taşınmaz):</strong> {detail.property?.ownerName ?? '—'}</p>
                  {detail.status === 'COMPLETED' && !detail.malikGuncellendiAt && (detail.heirs?.length ?? 0) > 0 && (
                    <Button variant="primary" disabled={malikUpdating} onClick={malikGuncelle}>{malikUpdating ? 'Güncelleniyor...' : 'Onayla ve malik güncelle'}</Button>
                  )}
                  {detail.malikGuncellendiAt && <p className="text-success small">Malik {new Date(detail.malikGuncellendiAt).toLocaleDateString('tr-TR')} tarihinde güncellendi.</p>}
                  {detail.status !== 'COMPLETED' && <p className="text-muted small">İntikal durumu &quot;Tamamlandı&quot; olduğunda bu buton aktif olur.</p>}
                </Tab.Pane>
              </Tab.Content>
            </Tab.Container>
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>Kapat</Button>
      </Modal.Footer>
    </Modal>
  )
}

function KurumForm({ detail, saving, onSave }: { detail: Detail; saving: boolean; onSave: (p: Record<string, unknown>) => void }) {
  const [form, setForm] = useState({
    status: detail.status,
    adliyeBasvuruTarihi: detail.adliyeBasvuruTarihi?.slice(0, 10) ?? '',
    adliyeDosyaNo: detail.adliyeDosyaNo ?? '',
    adliyeSonucTarihi: detail.adliyeSonucTarihi?.slice(0, 10) ?? '',
    adliyeDurum: detail.adliyeDurum ?? '',
    noterVarMi: detail.noterVarMi,
    noterVekaletDuzenlendiMi: detail.noterVekaletDuzenlendiMi,
    noterTarih: detail.noterTarih?.slice(0, 10) ?? '',
    vergiBeyanTarihi: detail.vergiBeyanTarihi?.slice(0, 10) ?? '',
    vergiBeyanYili: detail.vergiBeyanYili ?? '',
    vergiMatrah: detail.vergiMatrah ?? '',
    vergiTahakkuk: detail.vergiTahakkuk ?? '',
    vergiTaksitSayisi: detail.vergiTaksitSayisi ?? '',
    vergiOdemeDurumu: detail.vergiOdemeDurumu ?? '',
    belediyeBeyanTarihi: detail.belediyeBeyanTarihi?.slice(0, 10) ?? '',
    belediyeYeniMalikBildirimi: detail.belediyeYeniMalikBildirimi ?? '',
    belediyeHarc: detail.belediyeHarc ?? '',
    tapuBasvuruTarihi: detail.tapuBasvuruTarihi?.slice(0, 10) ?? '',
    tapuRandevuTarihi: detail.tapuRandevuTarihi?.slice(0, 10) ?? '',
    tapuTamamlanmaTarihi: detail.tapuTamamlanmaTarihi?.slice(0, 10) ?? '',
    tapuYeniMalikKaydi: detail.tapuYeniMalikKaydi ?? '',
  })

  useEffect(() => {
    setForm({
      status: detail.status,
      adliyeBasvuruTarihi: detail.adliyeBasvuruTarihi?.slice(0, 10) ?? '',
      adliyeDosyaNo: detail.adliyeDosyaNo ?? '',
      adliyeSonucTarihi: detail.adliyeSonucTarihi?.slice(0, 10) ?? '',
      adliyeDurum: detail.adliyeDurum ?? '',
      noterVarMi: detail.noterVarMi,
      noterVekaletDuzenlendiMi: detail.noterVekaletDuzenlendiMi,
      noterTarih: detail.noterTarih?.slice(0, 10) ?? '',
      vergiBeyanTarihi: detail.vergiBeyanTarihi?.slice(0, 10) ?? '',
      vergiBeyanYili: String(detail.vergiBeyanYili ?? ''),
      vergiMatrah: String(detail.vergiMatrah ?? ''),
      vergiTahakkuk: String(detail.vergiTahakkuk ?? ''),
      vergiTaksitSayisi: String(detail.vergiTaksitSayisi ?? ''),
      vergiOdemeDurumu: detail.vergiOdemeDurumu ?? '',
      belediyeBeyanTarihi: detail.belediyeBeyanTarihi?.slice(0, 10) ?? '',
      belediyeYeniMalikBildirimi: detail.belediyeYeniMalikBildirimi ?? '',
      belediyeHarc: String(detail.belediyeHarc ?? ''),
      tapuBasvuruTarihi: detail.tapuBasvuruTarihi?.slice(0, 10) ?? '',
      tapuRandevuTarihi: detail.tapuRandevuTarihi?.slice(0, 10) ?? '',
      tapuTamamlanmaTarihi: detail.tapuTamamlanmaTarihi?.slice(0, 10) ?? '',
      tapuYeniMalikKaydi: detail.tapuYeniMalikKaydi ?? '',
    })
  }, [detail])

  const handleSave = () => {
    const patch: Record<string, unknown> = {
      status: form.status,
      adliyeBasvuruTarihi: form.adliyeBasvuruTarihi || null,
      adliyeDosyaNo: form.adliyeDosyaNo || null,
      adliyeSonucTarihi: form.adliyeSonucTarihi || null,
      adliyeDurum: form.adliyeDurum || null,
      noterVarMi: form.noterVarMi,
      noterVekaletDuzenlendiMi: form.noterVekaletDuzenlendiMi,
      noterTarih: form.noterTarih || null,
      vergiBeyanTarihi: form.vergiBeyanTarihi || null,
      vergiBeyanYili: form.vergiBeyanYili ? Number(form.vergiBeyanYili) : null,
      vergiMatrah: form.vergiMatrah ? Number(form.vergiMatrah) : null,
      vergiTahakkuk: form.vergiTahakkuk ? Number(form.vergiTahakkuk) : null,
      vergiTaksitSayisi: form.vergiTaksitSayisi ? Number(form.vergiTaksitSayisi) : null,
      vergiOdemeDurumu: form.vergiOdemeDurumu || null,
      belediyeBeyanTarihi: form.belediyeBeyanTarihi || null,
      belediyeYeniMalikBildirimi: form.belediyeYeniMalikBildirimi || null,
      belediyeHarc: form.belediyeHarc ? Number(form.belediyeHarc) : null,
      tapuBasvuruTarihi: form.tapuBasvuruTarihi || null,
      tapuRandevuTarihi: form.tapuRandevuTarihi || null,
      tapuTamamlanmaTarihi: form.tapuTamamlanmaTarihi || null,
      tapuYeniMalikKaydi: form.tapuYeniMalikKaydi || null,
    }
    onSave(patch)
  }

  return (
    <div>
      <Row className="g-2 mb-2">
        <Col md={3}><Form.Label className="small">Genel durum</Form.Label><Form.Select size="sm" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></Col>
      </Row>
      <h6 className="mt-3 small text-muted">Adliye</h6>
      <Row className="g-2 mb-2">
        <Col md={3}><Form.Control size="sm" type="date" placeholder="Veraset ilamı başvuru" value={form.adliyeBasvuruTarihi} onChange={(e) => setForm((f) => ({ ...f, adliyeBasvuruTarihi: e.target.value }))} /></Col>
        <Col md={3}><Form.Control size="sm" placeholder="Dosya no" value={form.adliyeDosyaNo} onChange={(e) => setForm((f) => ({ ...f, adliyeDosyaNo: e.target.value }))} /></Col>
        <Col md={3}><Form.Control size="sm" type="date" placeholder="Sonuç tarihi" value={form.adliyeSonucTarihi} onChange={(e) => setForm((f) => ({ ...f, adliyeSonucTarihi: e.target.value }))} /></Col>
        <Col md={2}><Form.Select size="sm" value={form.adliyeDurum} onChange={(e) => setForm((f) => ({ ...f, adliyeDurum: e.target.value }))}><option value="">—</option><option value="bekliyor">Bekliyor</option><option value="tamamlandı">Tamamlandı</option></Form.Select></Col>
      </Row>
      <h6 className="mt-2 small text-muted">Noter</h6>
      <Row className="g-2 mb-2">
        <Col md={2}><Form.Check type="checkbox" label="Noter işlemi var" checked={form.noterVarMi} onChange={(e) => setForm((f) => ({ ...f, noterVarMi: e.target.checked }))} /></Col>
        <Col md={2}><Form.Check type="checkbox" label="Vekalet düzenlendi" checked={form.noterVekaletDuzenlendiMi} onChange={(e) => setForm((f) => ({ ...f, noterVekaletDuzenlendiMi: e.target.checked }))} /></Col>
        <Col md={2}><Form.Control size="sm" type="date" value={form.noterTarih} onChange={(e) => setForm((f) => ({ ...f, noterTarih: e.target.value }))} /></Col>
      </Row>
      <h6 className="mt-2 small text-muted">Vergi dairesi</h6>
      <Row className="g-2 mb-2">
        <Col md={2}><Form.Control size="sm" type="date" placeholder="Beyan tarihi" value={form.vergiBeyanTarihi} onChange={(e) => setForm((f) => ({ ...f, vergiBeyanTarihi: e.target.value }))} /></Col>
        <Col md={1}><Form.Control size="sm" type="number" placeholder="Yıl" value={form.vergiBeyanYili} onChange={(e) => setForm((f) => ({ ...f, vergiBeyanYili: e.target.value }))} /></Col>
        <Col md={2}><Form.Control size="sm" type="number" step="0.01" placeholder="Matrah" value={form.vergiMatrah} onChange={(e) => setForm((f) => ({ ...f, vergiMatrah: e.target.value }))} /></Col>
        <Col md={2}><Form.Control size="sm" type="number" step="0.01" placeholder="Tahakkuk" value={form.vergiTahakkuk} onChange={(e) => setForm((f) => ({ ...f, vergiTahakkuk: e.target.value }))} /></Col>
        <Col md={1}><Form.Control size="sm" type="number" placeholder="Taksit" value={form.vergiTaksitSayisi} onChange={(e) => setForm((f) => ({ ...f, vergiTaksitSayisi: e.target.value }))} /></Col>
        <Col md={2}><Form.Select size="sm" value={form.vergiOdemeDurumu} onChange={(e) => setForm((f) => ({ ...f, vergiOdemeDurumu: e.target.value }))}><option value="">—</option><option value="bekliyor">Bekliyor</option><option value="kısmi">Kısmi</option><option value="tamamlandı">Tamamlandı</option></Form.Select></Col>
      </Row>
      <h6 className="mt-2 small text-muted">Belediye</h6>
      <Row className="g-2 mb-2">
        <Col md={2}><Form.Control size="sm" type="date" value={form.belediyeBeyanTarihi} onChange={(e) => setForm((f) => ({ ...f, belediyeBeyanTarihi: e.target.value }))} /></Col>
        <Col md={2}><Form.Control size="sm" type="number" step="0.01" placeholder="Harç" value={form.belediyeHarc} onChange={(e) => setForm((f) => ({ ...f, belediyeHarc: e.target.value }))} /></Col>
        <Col md={6}><Form.Control size="sm" placeholder="Yeni malik bildirimi" value={form.belediyeYeniMalikBildirimi} onChange={(e) => setForm((f) => ({ ...f, belediyeYeniMalikBildirimi: e.target.value }))} /></Col>
      </Row>
      <h6 className="mt-2 small text-muted">Tapu</h6>
      <Row className="g-2 mb-2">
        <Col md={2}><Form.Control size="sm" type="date" placeholder="Başvuru" value={form.tapuBasvuruTarihi} onChange={(e) => setForm((f) => ({ ...f, tapuBasvuruTarihi: e.target.value }))} /></Col>
        <Col md={2}><Form.Control size="sm" type="date" placeholder="Randevu" value={form.tapuRandevuTarihi} onChange={(e) => setForm((f) => ({ ...f, tapuRandevuTarihi: e.target.value }))} /></Col>
        <Col md={2}><Form.Control size="sm" type="date" placeholder="Tamamlanma" value={form.tapuTamamlanmaTarihi} onChange={(e) => setForm((f) => ({ ...f, tapuTamamlanmaTarihi: e.target.value }))} /></Col>
        <Col md={6}><Form.Control size="sm" placeholder="Yeni malik kaydı" value={form.tapuYeniMalikKaydi} onChange={(e) => setForm((f) => ({ ...f, tapuYeniMalikKaydi: e.target.value }))} /></Col>
      </Row>
      <Button size="sm" variant="primary" className="mt-2" disabled={saving} onClick={handleSave}>{saving ? 'Kaydediliyor...' : 'Kurum bilgilerini kaydet'}</Button>
    </div>
  )
}
