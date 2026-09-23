'use client'
import { useEffect, useState } from 'react'
import { Alert, Button, Form } from 'react-bootstrap'
import MemberPicker from './MemberPicker'
type Settings = { enabled: boolean; autoAssign: boolean; followupHours: number; leadHours: number; escalateHours: number; advisorIds: string[] }
export default function WorkflowSettings() {
  const [data, setData] = useState<Settings | null>(null),
    [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    fetch('/api/crm/workflow-settings')
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.error)
        setData(d)
      })
      .catch((e) => setError(e.message))
  }, [])
  async function save(run = false) {
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/crm/workflow-settings', {
        method: run ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: run ? '{}' : JSON.stringify(data),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setMessage(run ? `${d.created} yeni takip görevi oluşturuldu.` : 'Takip kuralları kaydedildi.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}
      {data && (
        <Form
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}>
          <h5>Otomatik takip</h5>
          <Form.Check
            className="mb-3"
            type="switch"
            label="Görüşme sonrası takip, ilk iletişim ve gecikme görevleri oluştur"
            checked={data.enabled}
            onChange={(e) => setData({ ...data, enabled: e.target.checked })}
          />
          <p className="small text-muted">
            Son 7 günün yeni müşteri ve görüşmeleri işlenir. Her olay için tek görev oluşturulur. Zamanlanmış çalışma için sunucudaki hatırlatma
            servisi kullanılır.
          </p>
          {(
            [
              ['followupHours', 'Görüşmeden kaç saat sonra takip edilsin?'],
              ['leadHours', 'Yeni müşteriye kaç saat içinde dönülsün?'],
              ['escalateHours', 'Geciken iş kaç saat sonra yöneticiye bildirilsin?'],
            ] as const
          ).map(([key, label]) => (
            <Form.Group className="mb-3" key={key}>
              <Form.Label>{label}</Form.Label>
              <Form.Control
                type="number"
                min={1}
                max={720}
                required
                value={data[key]}
                onChange={(e) => setData({ ...data, [key]: Number(e.target.value) })}
              />
            </Form.Group>
          ))}
          <h5>Yeni müşteri dağıtımı</h5>
          <Form.Check
            className="mb-3"
            type="switch"
            label="Yeni müşterileri seçili danışmanlara sırayla dağıt"
            checked={data.autoAssign}
            onChange={(e) => setData({ ...data, autoAssign: e.target.checked })}
          />
          <MemberPicker multiple value={data.advisorIds} onChange={(ids) => setData({ ...data, advisorIds: ids })} />
          <div className="d-flex gap-2 mt-3">
            <Button type="submit" disabled={busy}>
              Kuralları kaydet
            </Button>
            <Button variant="outline-primary" disabled={busy} onClick={() => save(true)}>
              Şimdi çalıştır
            </Button>
          </div>
        </Form>
      )}
    </div>
  )
}
