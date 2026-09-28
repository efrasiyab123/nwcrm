'use client'
import { useEffect, useState } from 'react'
import { Alert, Button, Form, Spinner, Table } from 'react-bootstrap'
import Link from 'next/link'
import Image from 'next/image'
import dynamic from 'next/dynamic'
import { resolvePhotoPreview } from '@/lib/mediaRef'
import { orderTour } from '@/lib/assistant-tour'
import { DEAL_STAGES } from '@/lib/crm-workflow'
const Map = dynamic(() => import('./AssistantMap'), { ssr: false })
export type WorkProperty = {
  id: string
  title: string
  description: string | null
  price: number | null
  currency: string
  city: string | null
  district: string | null
  rooms: string | null
  sqftGross: number | null
  sqftNet: number | null
  mainimage: string | null
  latitude: number | null
  longitude: number | null
  updatedAt: string
  status: string
  type: string
}
type Data = {
  properties: WorkProperty[]
  customers: { id: string; adSoyad: string; updatedAt: string; requestCount: number }[]
  matches: { customerId: string; customer: string; propertyId: string; score: number; reasons: string[] }[]
  tasks: { id: string; title: string; dueDate?: string }[]
  activity: { id: string; action: string; entityLabel: string; createdAt: string }[]
  deals: {
    id: string
    stage: string
    nextAction: string
    nextActionAt: string | null
    customer: { id: string; adSoyad: string }
    property: { id: string; title: string }
    offers: { side: string; amount: string; currency: string; note: string; createdAt: string }[]
  }[]
  tapu: { id: string; status: string; notes: string | null; property: { title: string }; documents: { id: string; originalFileName: string; docType: string }[]; checks: Record<string,boolean> }[]
  preference: { duration?: number; style?: string; checklist?: string }
  limited: boolean
}
const price = (p: WorkProperty) => (p.price == null ? 'Fiyat belirtilmemiş' : `${p.price.toLocaleString('tr-TR')} ${p.currency}`)
const date = (v?: string | null) => (v ? new Date(v).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' }) : 'Tarih yok')
const cell = (v: unknown) =>
  '"' +
  String(v ?? '')
    .replace(/^[=+@-]/, "'$&")
    .replace(/"/g, '""') +
  '"'
export default function AssistantWorkbench({ ask }: { ask: (message: string) => void }) {
  const [tourStart,setTourStart]=useState(''),[tourSlot,setTourSlot]=useState(60)
  const [now, setNow] = useState(() => Date.now())
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('Günüm'),
    [query, setQuery] = useState(''),
    [customer, setCustomer] = useState(''),
    [selected, setSelected] = useState<string[]>([])
  const [max, setMax] = useState(''),
    [currency, setCurrency] = useState('TRY'),
    [rooms, setRooms] = useState(''),
    [share, setShare] = useState(''),
    [note, setNote] = useState(''),
    [outcome, setOutcome] = useState('UNDECIDED')
  const [edit, setEdit] = useState<WorkProperty | null>(null),
    [editPrice, setEditPrice] = useState(''),
    [editText, setEditText] = useState(''),
    [editStatus, setEditStatus] = useState('Active')
  const [duration, setDuration] = useState(30),
    [style, setStyle] = useState(''),
    [checklist, setChecklist] = useState('')
  async function load() {
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/crm/assistant/workspace', { cache: 'no-store' })
      const d = await r.json()
      if (!r.ok) throw Error(d.error)
      setData(d)
      setNow(Date.now())
      setDuration(d.preference.duration || 30)
      setStyle(d.preference.style || '')
      setChecklist(d.preference.checklist || '')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0)
    return () => clearTimeout(timer)
  }, [])
  async function action(body: Record<string, unknown>) {
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/crm/assistant/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, requestId: crypto.randomUUID() }),
      })
      const d = await r.json()
      if (!r.ok) throw Error(d.error)
      if (d.url) setShare(new URL(d.url, location.origin).href)
      await load()
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }
  if (!data)
    return (
      <div className="p-3">
        {error ? (
          <Alert variant="warning">
            {error}
            <Button onClick={() => void load()}>Yeniden dene</Button>
          </Alert>
        ) : (
          <Spinner size="sm" />
        )}
      </div>
    )
  const matchingIds = new Set(data.matches.filter((m) => m.customerId === customer).map((m) => m.propertyId))
  const shown = data.properties.filter(
    (p) =>
      (!query || `${p.title} ${p.city || ''} ${p.district || ''}`.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR'))) &&
      (!customer || matchingIds.has(p.id)) &&
      (!max || (p.price !== null && p.currency === currency && p.price <= Number(max))) &&
      (!rooms || p.rooms === rooms),
  )
  const chosen = selected.map(id => data.properties.find(p => p.id === id)).filter((p): p is WorkProperty => !!p)
  function exportCsv() {
    const rows = [
      ['Başlık', 'Şehir', 'İlçe', 'Oda', 'Brüt m²', 'Fiyat', 'Para birimi', 'Kaynak'],
      ...shown.map((p) => [
        p.title,
        p.city,
        p.district,
        p.rooms,
        p.sqftGross,
        p.price,
        p.currency,
        new URL('/property/details/' + encodeURIComponent(p.id), location.origin).href,
      ]),
    ]
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'new-world-ilanlar.csv'
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="p-3 overflow-auto" style={{ flex: 1, minHeight: 0 }}>
      <div className="d-flex flex-wrap gap-2 mb-3">
        {['Günüm', 'Portföy', 'Eşleşmeler', 'Karşılaştır', 'Harita', 'Teklif / Tapu', 'İşlem geçmişi', 'Tercihler'].map((t) => (
          <Button key={t} size="sm" variant={tab === t ? 'primary' : 'outline-secondary'} onClick={() => setTab(t)}>
            {t}
          </Button>
        ))}
        <Button size="sm" variant="link" disabled={busy} onClick={() => void load()}>
          Yenile
        </Button>
      </div>
      {error && <Alert variant="warning">{error}</Alert>}
      {data.limited && <Alert variant="info">Çalışma alanında en fazla 500 ilan/müşteri incelenir; tam liste için CRM modülünü kullanın.</Alert>}
      {tab === 'Günüm' && (
        <>
          <h5>Önceliklerin</h5>
          {data.tasks.length ? (
            data.tasks.map((t) => (
              <div className="border rounded p-2 mb-2" key={t.id}>
                <Link href={'/pages/calendar?task=' + encodeURIComponent(t.id)}>{t.title}</Link>
                <div className="small">
                  {date(t.dueDate)} {t.dueDate && Date.parse(t.dueDate) < now ? '· Gecikmiş' : ''}
                </div>
              </div>
            ))
          ) : (
            <p>Açık görevin yok.</p>
          )}
          <h6>Takip gerektirebilecek kayıtlar</h6>
          {data.customers
            .filter((c) => now - Date.parse(c.updatedAt) > 14 * 86400000)
            .slice(0, 10)
            .map((c) => (
              <div className="mb-2" key={c.id}>
                <Link href={'/customers/details?id=' + encodeURIComponent(c.id)}>{c.adSoyad}</Link> · Müşteri kaydı 14 gündür güncellenmemiş{' '}
                <Button size="sm" variant="link" onClick={() => ask(`${c.adSoyad} için bir takip hatırlatması planlayalım`)}>
                  Takip planla
                </Button>
              </div>
            ))}
          <h6>Portföy güncelliği</h6>
          {data.properties
            .filter((p) => now - Date.parse(p.updatedAt) > 30 * 86400000)
            .slice(0, 10)
            .map((p) => (
              <p key={p.id}>
                <Link href={'/property/details/' + p.id}>{p.title}</Link> · 30 gündür güncellenmemiş; fiyat ve müsaitliği teyit edin.
              </p>
            ))}
        </>
      )}
      {['Portföy', 'Harita', 'Karşılaştır', 'Eşleşmeler'].includes(tab) && (
        <>
          <div className="row g-2 mb-3">
            <div className="col-sm-4">
              <Form.Control value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Başlık, şehir veya ilçe" aria-label="İlan ara" />
            </div>
            <div className="col-sm-4">
              <Form.Select value={customer} onChange={(e) => setCustomer(e.target.value)} aria-label="Müşteri eşleşmesi">
                <option value="">Tüm müşteriler / ilanlar</option>
                {data.customers.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.adSoyad}
                  </option>
                ))}
              </Form.Select>
            </div>
            <div className="col-sm-4 d-flex gap-1">
              <Form.Control placeholder="En yüksek fiyat" value={max} onChange={(e) => setMax(e.target.value)} type="number" min={0} />
              <Form.Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {['TRY', 'USD', 'EUR', 'GBP'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Form.Select>
              <Form.Control placeholder="3+1" value={rooms} onChange={(e) => setRooms(e.target.value)} aria-label="Oda sayısı" />
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <span>
              {shown.length} sonuç · {selected.length} seçili
            </span>
            <Button size="sm" variant="outline-primary" onClick={exportCsv}>
              Excel için CSV
            </Button>
            <Button
              size="sm"
              disabled={!chosen.length}
              onClick={() => window.open('/api/crm/assistant/presentation?ids=' + encodeURIComponent(selected.join(',')), '_blank', 'noopener')}>
              PDF sunum
            </Button>
            <Button
              size="sm"
              disabled={!chosen.length || !customer || busy}
              onClick={() => void action({ action: 'share', customerId: customer, propertyIds: selected })}>
              Müşteri seçim bağlantısı oluştur
            </Button>
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={!chosen.length}
              onClick={() =>
                setNote(
                  chosen.map((p) => `${p.title} — ${price(p)} · ${p.city || ''} ${p.district || ''} · ${p.rooms || 'Oda belirtilmemiş'}`).join('\n'),
                )
              }>
              Mesaj taslağı
            </Button>
          </div>
          {share && (
            <Alert variant="success">
              7 gün geçerli seçim sayfası:{' '}
              <a href={share} target="_blank" rel="noreferrer">
                Bağlantıyı aç
              </a>
              <Button
                size="sm"
                variant="link"
                onClick={() => void navigator.clipboard.writeText(share).catch(() => setError('Bağlantıyı seçip kopyalayın.'))}>
                Kopyala
              </Button>
            </Alert>
          )}
          {tab === 'Harita' ? (
            <Map properties={shown} />
          ) : tab === 'Karşılaştır' ? (
            <>
              <Table responsive bordered>
                <thead>
                  <tr>
                    <th>Özellik</th>
                    {chosen.map((p) => (
                      <th key={p.id}>{p.title}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {['Fiyat', 'Konum', 'Oda', 'Brüt m²', 'Net m²'].map((label, i) => (
                    <tr key={label}>
                      <th>{label}</th>
                      {chosen.map((p) => (
                        <td key={p.id}>
                          {[price(p), [p.city, p.district].filter(Boolean).join(' / '), p.rooms, p.sqftGross, p.sqftNet][i] ?? 'Belirtilmemiş'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </Table>
              <div className="border rounded p-2 mb-2"><Form.Label>İlk ziyaret (Türkiye saati)<Form.Control type="datetime-local" value={tourStart} onChange={e=>setTourStart(e.target.value)}/></Form.Label><Form.Label>Ziyaretler arası süre<Form.Select value={tourSlot} onChange={e=>setTourSlot(Number(e.target.value))}>{[30,45,60,90,120].map(n=><option key={n} value={n}>{n} dakika</option>)}</Form.Select></Form.Label>{tourStart&&<ol>{chosen.map((p,i)=><li key={p.id}>{p.title} — {new Date(Date.parse(tourStart+':00+03:00')+i*tourSlot*60000).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'})}</li>)}</ol>}<Button size="sm" disabled={!customer||!chosen.length||!tourStart||busy} onClick={()=>void action({action:'tour',customerId:customer,propertyIds:selected,start:tourStart,slot:tourSlot})}>Bu sırayı ve saatleri onayla, takvime ekle</Button></div>
              <p className="small">Karşılaştırma için Portföy bölümünden en fazla 10 ilan seçin.</p>
              <Button
                size="sm"
                disabled={!chosen.length}
                onClick={() => {
                  setSelected(orderTour(chosen).map((p) => p.id))
                  setNote(
                    orderTour(chosen)
                      .map((p, i) => `${i + 1}. ${p.title} — ${p.city || ''} / ${p.district || ''}`)
                      .join('\n'),
                  )
                }}>
                Konuma göre gösterim sırası hazırla
              </Button>
              <small className="d-block">İlk seçtiğiniz ilandan kuş uçuşu en yakın komşuya göre sıralanır; trafik ve müsaitlik hesaplanmaz. Konumu olmayanlar sona eklenir.</small>
            </>
          ) : (
            <div className="row g-3">
              {shown.map((p) => (
                <div key={p.id} className="col-md-6">
                  <div className="border rounded p-3 h-100">
                    {p.mainimage && (
                      <Image
                        unoptimized
                        src={resolvePhotoPreview(p.mainimage) || ''}
                        alt={p.title}
                        width={300}
                        height={160}
                        style={{ width: '100%', objectFit: 'cover', borderRadius: 8 }}
                      />
                    )}
                    <Form.Check
                      id={`assistant-property-${p.id}`}
                      checked={selected.includes(p.id)}
                      label={p.title}
                      onChange={(e) => setSelected(e.target.checked ? [...selected, p.id].slice(0, 10) : selected.filter((id) => id !== p.id))}
                    />
                    <strong>{price(p)}</strong>
                    <div>
                      {p.city} / {p.district} · {p.rooms || '?'} · {p.sqftGross ?? '?'} m²
                    </div>
                    <Link href={'/property/details/' + p.id}>Kaynağı aç</Link>
                    <Button
                      size="sm"
                      variant="link"
                      onClick={() => {
                        setEdit(p)
                        setEditPrice(String(p.price || ''))
                        setEditText(p.description || '')
                        setEditStatus(p.status)
                      }}>
                      Düzenle
                    </Button>
                    {data.matches
                      .filter((m) => m.propertyId === p.id && (!customer || m.customerId === customer))
                      .slice(0, 3)
                      .map((m) => (
                        <details key={m.customerId}>
                          <summary>
                            {m.customer}: %{Math.round(m.score)} eşleşme
                          </summary>
                          <ul>
                            {m.reasons.map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                          <Link href={'/customers/details?id=' + m.customerId}>Talep kaynağı</Link>
                        </details>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {edit && (
            <div className="border rounded p-3 mt-3">
              <h6>{edit.title} — değişiklik önizlemesi</h6>
              <Form.Label>
                Fiyat ({edit.currency})<Form.Control value={editPrice} onChange={(e) => setEditPrice(e.target.value)} />
              </Form.Label>
              <Form.Select value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                <option value="Active">Aktif</option>
                <option value="Passive">Pasif</option>
              </Form.Select>
              <Form.Control as="textarea" rows={3} value={editText} onChange={(e) => setEditText(e.target.value)} />
              <p>
                Önceki fiyat: {price(edit)} · Yeni fiyat: {editPrice} {edit.currency}
              </p>
              <Button
                disabled={busy}
                onClick={() =>
                  void action({
                    action: 'property',
                    id: edit.id,
                    version: edit.updatedAt,
                    fields: { price: editPrice, description: editText, status: editStatus },
                  }).then((ok) => {
                    if (ok) setEdit(null)
                  })
                }>
                Değişiklikleri onayla ve kaydet
              </Button>
              <Button variant="link" onClick={() => setEdit(null)}>
                Vazgeç
              </Button>
            </div>
          )}
          <div className="mt-3">
            <Form.Label>Mesaj / gösterim notu</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ses dökümünü veya görüşme sonucunu buraya yazabilirsiniz."
            />
            <div className="d-flex flex-wrap gap-2 mt-2">
              <Button
                size="sm"
                variant="outline-secondary"
                disabled={!note}
                onClick={() => void navigator.clipboard.writeText(note).catch(() => setError('Metni seçip kopyalayın.'))}>
                Metni kopyala
              </Button>
              <Form.Select style={{ maxWidth: 200 }} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                <option value="UNDECIDED">Kararsız</option>
                <option value="INTERESTED">İlgileniyor</option>
                <option value="NOT_INTERESTED">Uygun bulmadı</option>
                <option value="OFFER">Teklif istiyor</option>
              </Form.Select>
              <Button
                size="sm"
                disabled={busy || !customer || !note}
                onClick={() =>
                  void action({
                    action: 'meeting',
                    input: {
                      customerId: customer,
                      kind: 'VISIT',
                      occurredAt: new Date().toISOString(),
                      notes: note,
                      properties: selected.map((propertyId) => ({ propertyId, outcome, notes: note })),
                    },
                  }).then((ok) => {
                    if (ok) setNote('')
                  })
                }>
                Seçili müşteri ve ilanlara görüşme notunu kaydet
              </Button>
            </div>
          </div>
        </>
      )}
      {tab === 'Teklif / Tapu' && (
        <>
          <h5>Satış süreci ve teklifler</h5>
          {data.deals.map((d) => (
            <div key={d.id} className="border rounded p-2 mb-2">
              <Link href={'/customers/details?id=' + d.customer.id}>{d.customer.adSoyad}</Link> ·{' '}
              <Link href={'/property/details/' + d.property.id}>{d.property.title}</Link>
              <div>
                {DEAL_STAGES[d.stage as keyof typeof DEAL_STAGES] || d.stage} · Sonraki iş: {d.nextAction || 'Belirtilmemiş'} · {date(d.nextActionAt)}
              </div>
              {d.offers.map((o, i) => (
                <div key={i} className="small">
                  {date(o.createdAt)} · {o.side} · {o.amount} {o.currency} · {o.note}
                </div>
              ))}
            </div>
          ))}
          <h5>Tapu dosyaları</h5>
          {data.tapu.map((t) => (
            <div key={t.id} className="border rounded p-2 mb-2">
              {t.property.title} · {t.status} · {t.documents.length} belge<div>{t.notes}</div><ul>{t.documents.map(d=><li key={d.id}>{d.originalFileName} · {d.docType}</li>)}</ul>
              {checklist && (
                <details>
                  <summary>Ofis kontrol listesi</summary>
                  <div>{checklist.split("\n").filter(Boolean).slice(0,40).map((label,index)=><Form.Check id={`tapu-${t.id}-${index}`} key={label} label={label} checked={!!t.checks[label]} disabled={busy} onChange={e=>void action({action:"checklist",id:t.id,label,done:e.target.checked})}/>)}</div>
                  <small>Belge sayısı evrakların tam olduğunu kanıtlamaz; dosyadan doğrulayın.</small>
                </details>
              )}
            </div>
          ))}
          <Link href="/panel/tapu/alis-satis">Tapu dosyalarını aç</Link>
        </>
      )}
      {tab === 'İşlem geçmişi' &&
        data.activity.map((a) => (
          <div className="border rounded p-2 mb-2" key={a.id}>
            {date(a.createdAt)} · {a.entityLabel} · {a.action}
            {a.action === 'ASSISTANT_PROPERTY_EDIT' && (
              <Button size="sm" variant="outline-warning" disabled={busy} onClick={() => void action({ action: 'undo', logId: a.id })}>
                Bu ilan değişikliğini geri al
              </Button>
            )}
          </div>
        ))}
      {tab === 'Tercihler' && (
        <div>
          <Form.Label>
            Varsayılan görüşme süresi
            <Form.Select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
              {[15, 30, 45, 60, 90, 120].map((n) => (
                <option key={n} value={n}>
                  {n} dakika
                </option>
              ))}
            </Form.Select>
          </Form.Label>
          <Form.Label className="d-block">
            İlan yazım tercihi
            <Form.Control value={style} maxLength={300} onChange={(e) => setStyle(e.target.value)} placeholder="Kısa, sade, abartısız" />
          </Form.Label>
          <Form.Label className="d-block">
            Ofis tapu evrak kontrol listesi
            <Form.Control
              as="textarea"
              rows={5}
              value={checklist}
              maxLength={2000}
              onChange={(e) => setChecklist(e.target.value)}
              placeholder="Ofisinizin takip ettiği evrakları satır satır yazın."
            />
          </Form.Label>
          <Button disabled={busy} onClick={() => void action({ action: 'preferences', duration, style, checklist })}>
            Tercihleri kaydet
          </Button>
        </div>
      )}
    </div>
  )
}
