'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useTransition } from 'react'
import { Button, Card, CardBody, Col, Form, Row } from 'react-bootstrap'
import { TURKEY_CITIES } from '../../add/data/cities'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

const TIP_OPTIONS = [
  { value: '', label: 'Tümü' },
  { value: 'Kisi', label: 'Kişi' },
  { value: 'Firma', label: 'Firma' },
]

const ROL_OPTIONS = [
  { value: '', label: 'Tümü' },
  { value: 'BUYER', label: 'Alıcı' },
  { value: 'TENANT', label: 'Kiracı' },
  { value: 'OWNER', label: 'Mal sahibi' },
  { value: 'INVESTOR', label: 'Yatırımcı' },
]

const DURUM_OPTIONS = [
  { value: '', label: 'Tümü' },
  { value: 'Aktif', label: 'Aktif' },
  { value: 'Pasif', label: 'Pasif' },
]

export default function CustomerListFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const get = (key: string) => searchParams.get(key) ?? ''

  const setFilters = useCallback(
    (updates: Record<string, string>) => {
      const next = new URLSearchParams(searchParams.toString())
      Object.entries(updates).forEach(([k, v]) => {
        if (v == null || v === '') next.delete(k)
        else next.set(k, v)
      })
      // Filtre değişince ilk sayfaya dön
      next.delete('page')
      startTransition(() => {
        router.push(`/customers/list-view?${next.toString()}`, { scroll: false })
      })
    },
    [router, searchParams]
  )

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    setFilters({
      adSoyad: (data.get('adSoyad') as string)?.trim() ?? '',
      tip: (data.get('tip') as string) ?? '',
      rol: (data.get('rol') as string) ?? '',
      durum: (data.get('durum') as string) ?? '',
      sehir: (data.get('sehir') as string)?.trim() ?? '',
      ilce: (data.get('ilce') as string)?.trim() ?? '',
      mahalle: (data.get('mahalle') as string)?.trim() ?? '',
      aralikMin: (data.get('aralikMin') as string)?.trim() ?? '',
      aralikMax: (data.get('aralikMax') as string)?.trim() ?? '',
      kaynak: (data.get('kaynak') as string)?.trim() ?? '',
    })
  }

  const handleClear = () => {
    startTransition(() => {
      router.push('/customers/list-view', { scroll: false })
    })
  }

  return (
    <Card className="mb-3">
      <CardBody>
        <Form onSubmit={handleSubmit}>
          <Row className="g-2 g-md-3">
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">Ad Soyad</Form.Label>
              <Form.Control
                type="text"
                name="adSoyad"
                placeholder="Ad veya soyad ile ara"
                defaultValue={get('adSoyad')}
                size="sm"
              />
            </Col>
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">Tip</Form.Label>
              <Form.Select name="tip" size="sm" defaultValue={get('tip')}>
                {TIP_OPTIONS.map((o) => (
                  <option key={o.value || 'all'} value={o.value}>{o.label}</option>
                ))}
              </Form.Select>
            </Col>
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">Rol</Form.Label>
              <Form.Select name="rol" size="sm" defaultValue={get('rol')} key={`rol-${get('rol')}`}>
                {ROL_OPTIONS.map((o) => (
                  <option key={o.value || 'all'} value={o.value}>{o.label}</option>
                ))}
              </Form.Select>
            </Col>
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">Durum</Form.Label>
              <Form.Select name="durum" size="sm" defaultValue={get('durum')}>
                {DURUM_OPTIONS.map((o) => (
                  <option key={o.value || 'all'} value={o.value}>{o.label}</option>
                ))}
              </Form.Select>
            </Col>
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">Şehir</Form.Label>
              <Form.Control
                type="text"
                name="sehir"
                list="filter-sehir"
                placeholder="Şehir"
                defaultValue={get('sehir')}
                size="sm"
              />
              <datalist id="filter-sehir">
                {TURKEY_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Col>
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">İlçe</Form.Label>
              <Form.Control
                type="text"
                name="ilce"
                placeholder="İlçe"
                defaultValue={get('ilce')}
                size="sm"
              />
            </Col>
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">Mahalle</Form.Label>
              <Form.Control
                type="text"
                name="mahalle"
                placeholder="Mahalle"
                defaultValue={get('mahalle')}
                size="sm"
              />
            </Col>
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">Bütçe Min</Form.Label>
              <Form.Control
                type="text"
                name="aralikMin"
                placeholder="Örn. 500000"
                defaultValue={get('aralikMin')}
                size="sm"
              />
            </Col>
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">Bütçe Max</Form.Label>
              <Form.Control
                type="text"
                name="aralikMax"
                placeholder="Örn. 2000000"
                defaultValue={get('aralikMax')}
                size="sm"
              />
            </Col>
            <Col xs={12} sm={6} lg={3}>
              <Form.Label className="small text-muted">Kaynak</Form.Label>
              <Form.Control
                type="text"
                name="kaynak"
                placeholder="Kaynak"
                defaultValue={get('kaynak')}
                size="sm"
              />
            </Col>
            <Col xs={12} sm={12} lg={6} className="d-flex gap-2 align-items-end">
              <Button type="submit" variant="primary" size="sm" disabled={isPending}>
                {isPending ? (
                  <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true" />
                ) : (
                  <IconifyIcon icon="ri:search-line" className="me-1" />
                )}
                Filtrele
              </Button>
              <Button type="button" variant="outline-secondary" size="sm" onClick={handleClear}>
                Temizle
              </Button>
            </Col>
          </Row>
        </Form>
      </CardBody>
    </Card>
  )
}
