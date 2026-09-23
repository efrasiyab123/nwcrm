'use client'
import { useEffect, useState } from 'react'
import { Alert, Button, Card, Form } from 'react-bootstrap'
type Data = {
  roles: string[]
  channels: Record<string, { allowed: boolean; source: string; at: string }>
  documents: { name: string; version: string; url: string; expiresAt: string }[]
}
export default function CustomerPreferences({ customerId }: { customerId: string }) {
  const [data, setData] = useState<Data | null>(null),
    [version, setVersion] = useState<string | null>(null),
    [error, setError] = useState(''),
    [success, setSuccess] = useState(''),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    fetch(`/api/crm/customer-preferences/${customerId}`)
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.error)
        setData(d.data)
        setVersion(d.updatedAt)
      })
      .catch((e) => setError(e.message))
  }, [customerId])
  async function save() {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const r = await fetch(`/api/crm/customer-preferences/${customerId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, updatedAt: version }),
      })
      const row = await r.json()
      if (!r.ok) throw new Error(row.error)
      setVersion(row.updatedAt)
      setSuccess('Bilgiler kaydedildi')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="mb-4">
      <Card.Body>
        <h4>Müşteri rolleri, iletişim tercihleri ve belgeler</h4>
        {error && <Alert variant="danger">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}
        {data && (
          <>
            <div className="d-flex gap-3 flex-wrap mb-3">
              {[
                ['BUYER', 'Alıcı'],
                ['OWNER', 'Mal sahibi'],
                ['TENANT', 'Kiracı'],
                ['INVESTOR', 'Yatırımcı'],
              ].map(([key, label]) => (
                <Form.Check
                  key={key}
                  label={label}
                  checked={data.roles.includes(key)}
                  onChange={(e) => setData({ ...data, roles: e.target.checked ? [...data.roles, key] : data.roles.filter((v) => v !== key) })}
                />
              ))}
            </div>
            <h5>İletişim tercihleri</h5>
            {[
              ['phone', 'Telefon'],
              ['email', 'E-posta'],
              ['whatsapp', 'WhatsApp'],
            ].map(([key, label]) => (
              <div key={key} className="row g-2 mb-3">
                <div className="col-md-3">
                  <Form.Check
                    label={`${label} iletişimine izinli`}
                    checked={data.channels[key]?.allowed || false}
                    onChange={(e) =>
                      setData({
                        ...data,
                        channels: {
                          ...data.channels,
                          [key]: { allowed: e.target.checked, source: data.channels[key]?.source || '', at: new Date().toISOString() },
                        },
                      })
                    }
                  />
                </div>
                <div className="col-md-9">
                  <Form.Control
                    placeholder="İzin kaynağı / açıklaması"
                    aria-label={`${label} izin kaynağı`}
                    value={data.channels[key]?.source || ''}
                    onChange={(e) =>
                      setData({
                        ...data,
                        channels: {
                          ...data.channels,
                          [key]: { allowed: data.channels[key]?.allowed || false, source: e.target.value, at: new Date().toISOString() },
                        },
                      })
                    }
                  />
                </div>
              </div>
            ))}
            <h5>Belge ve süre takibi</h5>
            {data.documents.map((doc, i) => (
              <div key={i} className="border rounded p-3 mb-2">
                <div className="row g-2">
                  {[
                    ['name', 'Belge adı'],
                    ['version', 'Sürüm'],
                    ['url', 'Belge bağlantısı'],
                    ['expiresAt', 'Son geçerlilik tarihi'],
                  ].map(([key, label]) => (
                    <div className="col-md-3" key={key}>
                      <Form.Label>{label}</Form.Label>
                      <Form.Control
                        type={key === 'expiresAt' ? 'date' : 'text'}
                        value={doc[key as keyof typeof doc]}
                        onChange={(e) =>
                          setData({ ...data, documents: data.documents.map((d, n) => (n === i ? { ...d, [key]: e.target.value } : d)) })
                        }
                      />
                    </div>
                  ))}
                </div>
                {doc.expiresAt && new Date(doc.expiresAt) < new Date() && <span className="text-danger">Belgenin süresi dolmuş.</span>}
                <Button variant="link" size="sm" onClick={() => setData({ ...data, documents: data.documents.filter((_, n) => n !== i) })}>
                  Belge satırını kaldır
                </Button>
              </div>
            ))}
            <div className="d-flex gap-2 mt-3">
              <Button
                variant="outline-secondary"
                onClick={() => setData({ ...data, documents: [...data.documents, { name: '', version: '1', url: '', expiresAt: '' }] })}>
                Belge ekle
              </Button>
              <Button disabled={busy} onClick={save}>
                {busy ? 'Kaydediliyor…' : 'Kaydet'}
              </Button>
            </div>
          </>
        )}
      </Card.Body>
    </Card>
  )
}
