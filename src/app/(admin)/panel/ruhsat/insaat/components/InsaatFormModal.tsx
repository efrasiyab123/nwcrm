'use client'

import { useEffect, useState } from 'react'
import { Button, Col, Form, Modal, Row } from 'react-bootstrap'
import { statusesForStage } from '@/lib/building-permit'

const BUILDING_CLASSES = ['1A', '1B', '2A', '2B', '2C', '3A', '3B', '3C', '4A', '4B', '4C', '5A', '5B', '5C', '5D']

export const EMPTY_INSAAT_FORM = {
  name: '',
  status: 'HAZIRLIK',
  city: 'Konya',
  district: '',
  neighborhood: '',
  block: '',
  parcel: '',
  municipality: '',
  address: '',
  ownerName: '',
  contractorName: '',
  inspectionFirm: '',
  buildingClass: '',
  floorCount: '',
  unitCount: '',
  constructionArea: '',
  permitNo: '',
  applicationDate: '',
  permitDate: '',
  easementDate: '',
  constructionStartDate: '',
  constructionEndDate: '',
  occupancyPermitNo: '',
  occupancyPermitDate: '',
  condominiumDate: '',
  note: '',
}
export type InsaatForm = typeof EMPTY_INSAAT_FORM

const dateInput = (v: unknown) => (typeof v === 'string' && v ? v.slice(0, 10) : '')
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v))

/** Turns a stored project into form values for editing. */
export function insaatToForm(p: Record<string, unknown>): InsaatForm {
  const f = { ...EMPTY_INSAAT_FORM }
  for (const k of Object.keys(f) as (keyof InsaatForm)[]) f[k] = str(p[k])
  for (const k of ['applicationDate', 'permitDate', 'easementDate', 'constructionStartDate', 'constructionEndDate', 'occupancyPermitDate', 'condominiumDate'] as const)
    f[k] = dateInput(p[k])
  f.constructionArea = p.constructionArea == null ? '' : String(p.constructionArea).replace('.', ',')
  return f
}

type Props = {
  show: boolean
  title: string
  initial: InsaatForm
  /** Status is changed from the detail page's status panel. */
  showStatus?: boolean
  /** Dates of later stages (kat irtifakı, inşaat, iskân, kat mülkiyeti), for correcting them when editing. */
  showStageDates?: boolean
  onHide: () => void
  onSubmit: (form: InsaatForm) => Promise<void>
}

export default function InsaatFormModal({ show, title, initial, showStatus = false, showStageDates = false, onHide, onSubmit }: Props) {
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (show) {
      setForm(initial)
      setError('')
    }
  }, [show, initial])

  const set = (key: keyof InsaatForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setError('İnşaat adı zorunlu')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSubmit(form)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal show={show} onHide={() => !saving && onHide()} size="lg" centered>
      <Form onSubmit={submit}>
        <Modal.Header closeButton>
          <Modal.Title>{title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <div className="alert alert-danger py-2">{error}</div>}

          <h6 className="text-muted text-uppercase small mb-2">Genel</h6>
          <Row className="g-2 mb-3">
            <Form.Group as={Col} md={showStatus ? 8 : 12} controlId="insaat-name">
              <Form.Label className="small">İnşaat Adı *</Form.Label>
              <Form.Control value={form.name} onChange={set('name')} placeholder="Örn. Hocacihan Konutları" autoFocus />
            </Form.Group>
            {showStatus && (
              <Form.Group as={Col} md={4} controlId="insaat-status">
                <Form.Label className="small">Durum</Form.Label>
                <Form.Select value={form.status} onChange={set('status')}>
                  {statusesForStage('RUHSAT').map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            )}
          </Row>

          <h6 className="text-muted text-uppercase small mb-2">Konum ve Tapu</h6>
          <Row className="g-2 mb-3">
            <Form.Group as={Col} md={4} controlId="insaat-city">
              <Form.Label className="small">İl</Form.Label>
              <Form.Control value={form.city} onChange={set('city')} />
            </Form.Group>
            <Form.Group as={Col} md={4} controlId="insaat-district">
              <Form.Label className="small">İlçe</Form.Label>
              <Form.Control value={form.district} onChange={set('district')} />
            </Form.Group>
            <Form.Group as={Col} md={4} controlId="insaat-neighborhood">
              <Form.Label className="small">Mahalle</Form.Label>
              <Form.Control value={form.neighborhood} onChange={set('neighborhood')} />
            </Form.Group>
            <Form.Group as={Col} md={3} controlId="insaat-block">
              <Form.Label className="small">Ada</Form.Label>
              <Form.Control value={form.block} onChange={set('block')} />
            </Form.Group>
            <Form.Group as={Col} md={3} controlId="insaat-parcel">
              <Form.Label className="small">Parsel</Form.Label>
              <Form.Control value={form.parcel} onChange={set('parcel')} />
            </Form.Group>
            <Form.Group as={Col} md={6} controlId="insaat-municipality">
              <Form.Label className="small">Belediye</Form.Label>
              <Form.Control value={form.municipality} onChange={set('municipality')} placeholder="Örn. Selçuklu Belediyesi" />
            </Form.Group>
            <Form.Group as={Col} md={12} controlId="insaat-address">
              <Form.Label className="small">Adres</Form.Label>
              <Form.Control value={form.address} onChange={set('address')} />
            </Form.Group>
          </Row>

          <h6 className="text-muted text-uppercase small mb-2">Taraflar</h6>
          <Row className="g-2 mb-3">
            <Form.Group as={Col} md={4} controlId="insaat-ownerName">
              <Form.Label className="small">Yapı Sahibi</Form.Label>
              <Form.Control value={form.ownerName} onChange={set('ownerName')} />
            </Form.Group>
            <Form.Group as={Col} md={4} controlId="insaat-contractorName">
              <Form.Label className="small">Müteahhit</Form.Label>
              <Form.Control value={form.contractorName} onChange={set('contractorName')} />
            </Form.Group>
            <Form.Group as={Col} md={4} controlId="insaat-inspectionFirm">
              <Form.Label className="small">Yapı Denetim Firması</Form.Label>
              <Form.Control value={form.inspectionFirm} onChange={set('inspectionFirm')} />
            </Form.Group>
          </Row>

          <h6 className="text-muted text-uppercase small mb-2">Yapı Bilgileri</h6>
          <Row className="g-2 mb-3">
            <Form.Group as={Col} md={3} controlId="insaat-buildingClass">
              <Form.Label className="small">Yapı Sınıfı</Form.Label>
              <Form.Select value={form.buildingClass} onChange={set('buildingClass')}>
                <option value="">Seçiniz</option>
                {BUILDING_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group as={Col} md={3} controlId="insaat-floorCount">
              <Form.Label className="small">Kat Adedi</Form.Label>
              <Form.Control type="number" min={0} value={form.floorCount} onChange={set('floorCount')} />
            </Form.Group>
            <Form.Group as={Col} md={3} controlId="insaat-unitCount">
              <Form.Label className="small">Bağımsız Bölüm</Form.Label>
              <Form.Control type="number" min={0} value={form.unitCount} onChange={set('unitCount')} />
            </Form.Group>
            <Form.Group as={Col} md={3} controlId="insaat-constructionArea">
              <Form.Label className="small">İnşaat Alanı (m²)</Form.Label>
              <Form.Control inputMode="decimal" value={form.constructionArea} onChange={set('constructionArea')} />
            </Form.Group>
          </Row>

          <h6 className="text-muted text-uppercase small mb-2">Ruhsat</h6>
          <Row className="g-2 mb-3">
            <Form.Group as={Col} md={4} controlId="insaat-permitNo">
              <Form.Label className="small">Ruhsat No</Form.Label>
              <Form.Control value={form.permitNo} onChange={set('permitNo')} />
            </Form.Group>
            <Form.Group as={Col} md={4} controlId="insaat-applicationDate">
              <Form.Label className="small">Başvuru Tarihi</Form.Label>
              <Form.Control type="date" value={form.applicationDate} onChange={set('applicationDate')} />
            </Form.Group>
            <Form.Group as={Col} md={4} controlId="insaat-permitDate">
              <Form.Label className="small">Ruhsat Tarihi</Form.Label>
              <Form.Control type="date" value={form.permitDate} onChange={set('permitDate')} />
            </Form.Group>
          </Row>

          {showStageDates && (
            <>
              <h6 className="text-muted text-uppercase small mb-2">Aşama Tarihleri</h6>
              <Row className="g-2 mb-3">
                <Form.Group as={Col} md={4} controlId="insaat-easementDate">
                  <Form.Label className="small">Kat İrtifakı Tescil</Form.Label>
                  <Form.Control type="date" value={form.easementDate} onChange={set('easementDate')} />
                </Form.Group>
                <Form.Group as={Col} md={4} controlId="insaat-constructionStartDate">
                  <Form.Label className="small">İnşaata Başlama</Form.Label>
                  <Form.Control type="date" value={form.constructionStartDate} onChange={set('constructionStartDate')} />
                </Form.Group>
                <Form.Group as={Col} md={4} controlId="insaat-constructionEndDate">
                  <Form.Label className="small">İnşaat Bitiş</Form.Label>
                  <Form.Control type="date" value={form.constructionEndDate} onChange={set('constructionEndDate')} />
                </Form.Group>
                <Form.Group as={Col} md={4} controlId="insaat-occupancyPermitNo">
                  <Form.Label className="small">İskân Belge No</Form.Label>
                  <Form.Control value={form.occupancyPermitNo} onChange={set('occupancyPermitNo')} />
                </Form.Group>
                <Form.Group as={Col} md={4} controlId="insaat-occupancyPermitDate">
                  <Form.Label className="small">İskân Tarihi</Form.Label>
                  <Form.Control type="date" value={form.occupancyPermitDate} onChange={set('occupancyPermitDate')} />
                </Form.Group>
                <Form.Group as={Col} md={4} controlId="insaat-condominiumDate">
                  <Form.Label className="small">Kat Mülkiyeti Tescil</Form.Label>
                  <Form.Control type="date" value={form.condominiumDate} onChange={set('condominiumDate')} />
                </Form.Group>
              </Row>
            </>
          )}

          <Form.Group controlId="insaat-note">
            <Form.Label className="small">Genel Not</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.note} onChange={set('note')} />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onHide} disabled={saving}>
            Vazgeç
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}
