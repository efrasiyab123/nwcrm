'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, Row, Col, Form, Button, Table, Badge } from 'react-bootstrap'
import { toast } from 'react-toastify'

const REPORT_TYPES: { value: string; label: string }[] = [
  { value: 'FIN_KASA_DEFTERI', label: 'Kasa Defteri' },
  { value: 'FIN_BANKA_EKSTRESI', label: 'Banka Ekstresi' },
  { value: 'FIN_GELIR_GIDER_OZET', label: 'Gelir-Gider Özet' },
  { value: 'FIN_NAKIT_AKIS', label: 'Nakit Akış' },
  { value: 'CARI_EKSTRE', label: 'Cari Ekstre' },
  { value: 'CARI_AGING', label: 'Cari Yaşlandırma (Aging)' },
  { value: 'FATURA_DURUM', label: 'Fatura Durum' },
  { value: 'FATURA_VADESI_GECEN', label: 'Vadesi Geçen Faturalar' },
  { value: 'KDV_OZET', label: 'KDV Özet' },
  { value: 'TEVKIFAT_OZET', label: 'Tevkifat Özet' },
  { value: 'BORDRO_OZET', label: 'Bordro Özet' },
  { value: 'PERSONEL_HAKEDIS_OZET', label: 'Personel Hakediş Özet' },
  { value: 'MASRAF_IADE', label: 'Masraf İade' },
  { value: 'PRIM_OZET', label: 'Prim Özet' },
  { value: 'KOMISYON_IS_BAZLI', label: 'Komisyon (İş Bazlı)' },
]

const VIEW_CURRENCIES = [
  { value: 'ORIGINAL', label: 'Orijinal para birimi' },
  { value: 'TRY', label: 'TRY' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' },
]

const FX_RULES = [
  { value: 'TRANSACTION_DATE', label: 'İşlem tarihi' },
  { value: 'VALUE_DATE', label: 'Valör tarihi' },
  { value: 'PERIOD_AVG', label: 'Dönem ortalama' },
]

const FX_SOURCES = [
  { value: 'AUTO', label: 'AUTO (TCMB → ECB → önceki gün)' },
  { value: 'TCMB', label: 'TCMB' },
  { value: 'ECB', label: 'ECB' },
]

type SummaryCard = { title: string; value: number; currency: string }
type ColumnDef = { key: string; label: string; type: string; format?: string }
type ReportResult = {
  report_type?: string
  summary_cards: SummaryCard[]
  columns: ColumnDef[]
  rows: Record<string, unknown>[]
  drilldown_supported: boolean
  fx_meta?: { sources_used: string[]; missing_days_filled: number; stale_cache_warning: boolean }
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: currency === 'TRY' ? 'TRY' : currency }).format(n)
}

function formatCell(val: unknown, col: ColumnDef): string {
  if (val == null) return ''
  if (col.format === 'money') return formatMoney(Number(val), 'TRY')
  if (col.type === 'date' && typeof val === 'string') return new Date(val).toLocaleDateString('tr-TR')
  return String(val)
}

export default function ReportCenterView() {
  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setMonth(d.getMonth() - 1)
    return d.toISOString().slice(0, 10)
  })
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [reportType, setReportType] = useState('FIN_KASA_DEFTERI')
  const [viewCurrency, setViewCurrency] = useState('TRY')
  const [fxRule, setFxRule] = useState('TRANSACTION_DATE')
  const [fxSource, setFxSource] = useState('AUTO')
  const [accountId, setAccountId] = useState('')
  const [cashCariId, setCashCariId] = useState('')
  const [accounts, setAccounts] = useState<{ id: string; name: string; type: string }[]>([])
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ReportResult | null>(null)
  const [selectedRow, setSelectedRow] = useState<Record<string, unknown> | null>(null)
  const [nitelikStats, setNitelikStats] = useState<{ acikIslemler: number; buAyTamamlanan: number; toplamMasraf: number; belgeEksik: number; ortalamaTamamlanmaSuresi: number | null } | null>(null)
  const [intikalStats, setIntikalStats] = useState<{ acikDosya: number; buYilTamamlanan: number; vergiToplam: number; belgeEksik: number; ortalamaSure: number | null } | null>(null)

  useEffect(() => {
    fetch('/api/tapu/miras-intikal/stats')
      .then((r) => r.json())
      .then((d) => !d.error && setIntikalStats(d))
      .catch(() => {})
  }, [])
  useEffect(() => {
    fetch('/api/tapu/nitelik-degisiklik/stats')
      .then((r) => r.json())
      .then((d) => !d.error && setNitelikStats(d))
      .catch(() => {})
  }, [])
  useEffect(() => {
    fetch('/api/finans/accounts?activeOnly=true')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setAccounts(d.map((a: { id: string; name: string; type?: string }) => ({ id: a.id, name: a.name, type: a.type || 'KASA' }))))
    fetch('/api/finans/caris')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setCaris(d))
  }, [])

  const runReport = () => {
    if (reportType === 'CARI_EKSTRE' && !cashCariId) {
      toast.warning('Cari ekstre için cari hesap seçin.')
      return
    }
    setLoading(true)
    setResult(null)
    const filters: { account_id?: string; cash_cari_id?: string } = {}
    if (reportType === 'FIN_KASA_DEFTERI' || reportType === 'FIN_BANKA_EKSTRESI' || reportType === 'FIN_GELIR_GIDER_OZET' || reportType === 'FIN_NAKIT_AKIS') {
      if (accountId) filters.account_id = accountId
    }
    if (reportType === 'CARI_EKSTRE' && cashCariId) filters.cash_cari_id = cashCariId

    fetch('/api/finans/reports/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report_type: reportType,
        start_date: startDate,
        end_date: endDate,
        view_currency: viewCurrency,
        fx_rule: fxRule,
        fx_source: fxSource,
        filters_json: Object.keys(filters).length ? filters : undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        setResult(data)
        setSelectedRow(null)
        toast.success('Rapor hazır.')
      })
      .catch((e) => {
        toast.error(e.message || 'Rapor alınamadı')
      })
      .finally(() => setLoading(false))
  }

  const needsAccount = ['FIN_KASA_DEFTERI', 'FIN_BANKA_EKSTRESI', 'FIN_GELIR_GIDER_OZET', 'FIN_NAKIT_AKIS'].includes(reportType)
  const needsCari = reportType === 'CARI_EKSTRE'

  return (
    <>
      {nitelikStats && (
        <Card className="mb-3 border-secondary">
          <Card.Header className="d-flex justify-content-between align-items-center">
            <strong>Taşınmaz Nitelik Değişikliği Özeti</strong>
            <Link href="/panel/tapu/nitelik" className="btn btn-sm btn-outline-primary">Modüle git</Link>
          </Card.Header>
          <Card.Body className="py-2">
            <Row className="g-2">
              <Col xs={6} md={2}><div className="small text-muted">Açık işlem</div><div className="fw-bold">{nitelikStats.acikIslemler}</div></Col>
              <Col xs={6} md={2}><div className="small text-muted">Bu ay tamamlanan</div><div className="fw-bold">{nitelikStats.buAyTamamlanan}</div></Col>
              <Col xs={6} md={2}><div className="small text-muted">Toplam masraf</div><div className="fw-bold">{formatMoney(nitelikStats.toplamMasraf)}</div></Col>
              <Col xs={6} md={2}><div className="small text-muted">Belge eksik</div><div className="fw-bold">{nitelikStats.belgeEksik}</div></Col>
              <Col xs={6} md={2}><div className="small text-muted">Ort. tamamlanma</div><div className="fw-bold">{nitelikStats.ortalamaTamamlanmaSuresi != null ? `${nitelikStats.ortalamaTamamlanmaSuresi} gün` : '—'}</div></Col>
            </Row>
          </Card.Body>
        </Card>
      )}
      {intikalStats && (
        <Card className="mb-3 border-secondary">
          <Card.Header className="d-flex justify-content-between align-items-center">
            <strong>Miras İntikal Özeti</strong>
            <Link href="/panel/tapu/miras-intikal" className="btn btn-sm btn-outline-primary">Modüle git</Link>
          </Card.Header>
          <Card.Body className="py-2">
            <Row className="g-2">
              <Col xs={6} md={2}><div className="small text-muted">Açık dosya</div><div className="fw-bold">{intikalStats.acikDosya}</div></Col>
              <Col xs={6} md={2}><div className="small text-muted">Bu yıl tamamlanan</div><div className="fw-bold">{intikalStats.buYilTamamlanan}</div></Col>
              <Col xs={6} md={2}><div className="small text-muted">Vergi toplamı</div><div className="fw-bold">{formatMoney(intikalStats.vergiToplam)}</div></Col>
              <Col xs={6} md={2}><div className="small text-muted">Belge eksik</div><div className="fw-bold">{intikalStats.belgeEksik}</div></Col>
              <Col xs={6} md={2}><div className="small text-muted">Ort. tamamlanma</div><div className="fw-bold">{intikalStats.ortalamaSure != null ? `${intikalStats.ortalamaSure} gün` : '—'}</div></Col>
            </Row>
          </Card.Body>
        </Card>
      )}
      <Card className="mb-3">
        <Card.Header><strong>Filtreler</strong></Card.Header>
        <Card.Body>
          <Row className="g-2">
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Tarih başlangıç</Form.Label>
                <Form.Control type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Tarih bitiş</Form.Label>
                <Form.Control type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="small">Rapor tipi</Form.Label>
                <Form.Select value={reportType} onChange={(e) => setReportType(e.target.value)}>
                  {REPORT_TYPES.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Görünüm para birimi</Form.Label>
                <Form.Select value={viewCurrency} onChange={(e) => setViewCurrency(e.target.value)}>
                  {VIEW_CURRENCIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Kur tarihi kuralı</Form.Label>
                <Form.Select value={fxRule} onChange={(e) => setFxRule(e.target.value)}>
                  {FX_RULES.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Kur kaynağı</Form.Label>
                <Form.Select value={fxSource} onChange={(e) => setFxSource(e.target.value)}>
                  {FX_SOURCES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            {needsAccount && (
              <Col md={3}>
                <Form.Group>
                  <Form.Label className="small">Hesap (Kasa/Banka)</Form.Label>
                  <Form.Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    <option value="">Tümü</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name} ({a.type})</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            )}
            {needsCari && (
              <Col md={3}>
                <Form.Group>
                  <Form.Label className="small">Cari</Form.Label>
                  <Form.Select value={cashCariId} onChange={(e) => setCashCariId(e.target.value)}>
                    <option value="">Seçin</option>
                    {caris.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            )}
          </Row>
          <div className="mt-2 d-flex gap-2 align-items-center">
            <Button variant="primary" onClick={runReport} disabled={loading}>
              {loading ? 'Hazırlanıyor...' : 'Raporu Getir'}
            </Button>
            <Button variant="outline-secondary" size="sm" disabled>Excel (ileride)</Button>
            <Button variant="outline-secondary" size="sm" disabled>PDF (ileride)</Button>
          </div>
        </Card.Body>
      </Card>

      {result && (
        <>
          {(viewCurrency === 'USD' || viewCurrency === 'EUR') && (
            <p className="text-info small mb-1">
              {viewCurrency} görünümü, işlem günkü kura göre TRY üzerinden çevrilmiştir.
            </p>
          )}
          {result.fx_meta && (result.fx_meta.missing_days_filled > 0 || result.fx_meta.stale_cache_warning) && (
            <p className="text-muted small">
              Kur: {result.fx_meta.sources_used.join(', ')}
              {result.fx_meta.missing_days_filled > 0 && ` · ${result.fx_meta.missing_days_filled} gün önceki kur ile dolduruldu`}
              {result.fx_meta.stale_cache_warning && ' · Eski önbellek uyarısı'}
            </p>
          )}

          <Row className="g-2 mb-3">
            {result.summary_cards.map((card, i) => (
              <Col key={i} md={2}>
                <Card className="border-0 shadow-sm h-100">
                  <Card.Body className="py-2">
                    <h6 className="text-muted small mb-0">{card.title}</h6>
                    <h5 className="mb-0">{card.currency ? formatMoney(card.value, card.currency) : String(card.value)}</h5>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>

          <Row>
            <Col md={selectedRow ? 8 : 12}>
              <Card>
                <Card.Header><strong>Rapor tablosu</strong></Card.Header>
                <Card.Body className="p-0">
                  <div className="table-responsive">
                    <Table size="sm" className="mb-0">
                      <thead>
                        <tr>
                          {result.columns.filter((c) => c.key !== 'id').map((c) => (
                            <th key={c.key}>{c.label}</th>
                          ))}
                          {result.drilldown_supported && <th></th>}
                        </tr>
                      </thead>
                      <tbody>
                        {result.rows.map((row, idx) => (
                          <tr
                            key={idx}
                            className={selectedRow === row ? 'table-active' : ''}
                            onClick={() => result.drilldown_supported && setSelectedRow(row)}
                            style={result.drilldown_supported ? { cursor: 'pointer' } : undefined}
                          >
                            {result.columns.filter((c) => c.key !== 'id').map((c) => (
                              <td key={c.key} className={c.type === 'number' ? 'text-end' : ''}>
                                {formatCell(row[c.key], c)}
                              </td>
                            ))}
                            {result.drilldown_supported && (
                              <td><Badge bg="secondary">Detay</Badge></td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            {selectedRow && result.drilldown_supported && (
              <Col md={4}>
                <Card>
                  <Card.Header className="d-flex justify-content-between align-items-center">
                    <strong>Detay</strong>
                    <Button size="sm" variant="outline-secondary" onClick={() => setSelectedRow(null)}>Kapat</Button>
                  </Card.Header>
                  <Card.Body>
                    {Boolean(selectedRow.id) && (
                      <p className="small mb-1">
                        Kayıt ID: <code>{String(selectedRow.id)}</code>
                      </p>
                    )}
                    {result.report_type === 'BORDRO_OZET' && Boolean(selectedRow.id) && (
                      <Button size="sm" variant="outline-primary" className="me-1" as="a" href={`/panel/finans/bordro/${selectedRow.id}`} target="_blank" rel="noreferrer">
                        Bordro detayına git
                      </Button>
                    )}
                    {(result.report_type === 'PRIM_OZET' || result.report_type === 'KOMISYON_IS_BAZLI') && Boolean(selectedRow.id) && (
                      <Button size="sm" variant="outline-primary" className="me-1" as="a" href="/panel/finans/satis-kapama" target="_blank" rel="noreferrer">
                        Satış kapama / Prim
                      </Button>
                    )}
                    {(result.report_type === 'FIN_KASA_DEFTERI' || result.report_type === 'FIN_BANKA_EKSTRESI') && Boolean(selectedRow.id) && (
                      <Button size="sm" variant="outline-primary" as="a" href={`/panel/finans/kasa?transactionId=${selectedRow.id}`} target="_blank" rel="noreferrer">
                        Kasa fişine git
                      </Button>
                    )}
                    {!['BORDRO_OZET', 'PRIM_OZET', 'KOMISYON_IS_BAZLI', 'FIN_KASA_DEFTERI', 'FIN_BANKA_EKSTRESI'].includes(result.report_type || '') && Boolean(selectedRow.id) && (
                      <Button size="sm" variant="outline-primary" as="a" href={`/panel/finans/kasa?transactionId=${selectedRow.id}`} target="_blank" rel="noreferrer">
                        Kayda git
                      </Button>
                    )}
                  </Card.Body>
                </Card>
              </Col>
            )}
          </Row>
        </>
      )}

      {!result && !loading && (
        <Card>
          <Card.Body className="text-center text-muted">
            Tarih aralığı ve rapor tipi seçip &quot;Raporu Getir&quot; ile raporu oluşturun.
          </Card.Body>
        </Card>
      )}
    </>
  )
}
