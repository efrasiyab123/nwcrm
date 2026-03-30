'use client'

import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import { useState } from 'react'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import TalepCard from './TalepCard'
import { defaultTalep, type TalepItem } from '../types/talep'

const MAX_TALEP = 5

type TaleplerSectionProps = {
  talepler: TalepItem[]
  onChange: (t: TalepItem[]) => void
}

export default function TaleplerSection({ talepler, onChange }: TaleplerSectionProps) {
  const addTalep = () => {
    if (talepler.length >= MAX_TALEP) return
    const id = `talep-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    onChange([...talepler, defaultTalep(id)])
  }

  const updateTalep = (index: number, talep: TalepItem) => {
    const next = [...talepler]
    next[index] = talep
    onChange(next)
  }

  const removeTalep = (index: number) => {
    onChange(talepler.filter((_, i) => i !== index))
  }

  return (
    <Card className="mt-3">
      <CardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <CardTitle as="h4" className="mb-1">Talepler</CardTitle>
          <p className="text-muted small mb-0">Müşteri taleplerini ekleyin. En fazla {MAX_TALEP} talep eklenebilir.</p>
        </div>
        <Button
          variant="primary"
          onClick={addTalep}
          disabled={talepler.length >= MAX_TALEP}
          className="d-inline-flex align-items-center gap-1"
        >
          <IconifyIcon icon="solar:add-circle-bold" width={20} height={20} />
          Talep Ekle {talepler.length > 0 && `(${talepler.length}/${MAX_TALEP})`}
        </Button>
      </CardHeader>
      <CardBody>
        {talepler.length === 0 ? (
          <Row>
            <Col xs={12}>
              <div className="border border-2 border-dashed rounded p-5 text-center text-muted">
                <IconifyIcon icon="solar:clipboard-list-bold-duotone" width={48} height={48} className="mb-2" />
                <p className="mb-2">Henüz talep eklenmedi.</p>
                <Button variant="outline-primary" onClick={addTalep}>
                  <IconifyIcon icon="solar:add-circle-bold" className="me-1" /> İlk Talep Ekle
                </Button>
              </div>
            </Col>
          </Row>
        ) : (
          <div className="d-flex flex-column gap-4">
            {talepler.map((talep, index) => (
              <TalepCard
                key={`${talep.id || 'talep'}-${index}`}
                index={index}
                talep={talep}
                onChange={(t) => updateTalep(index, t)}
                onRemove={() => removeTalep(index)}
                canRemove={talepler.length > 1}
              />
            ))}
            {talepler.length < MAX_TALEP && (
              <div className="text-center">
                <Button variant="outline-primary" onClick={addTalep}>
                  <IconifyIcon icon="solar:add-circle-bold" className="me-1" /> Yeni Talep Ekle ({talepler.length}/{MAX_TALEP})
                </Button>
              </div>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  )
}
