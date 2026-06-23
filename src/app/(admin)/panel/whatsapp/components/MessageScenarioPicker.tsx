'use client'

import { Form } from 'react-bootstrap'
import { scenarioByStyle, type MessageStyle, type ScenarioType } from '@/lib/whatsapp-scenarios'

export type { MessageStyle, ScenarioType }

type Props = {
  styleType: MessageStyle
  onStyleChange: (style: MessageStyle) => void
  scenario: ScenarioType
  onChange: (scenario: ScenarioType) => void
}

export default function MessageScenarioPicker({ styleType, onStyleChange, scenario, onChange }: Props) {
  const options = scenarioByStyle[styleType] || []

  return (
    <>
      <Form.Group className="mb-3">
        <Form.Label>Mesaj Tarzı</Form.Label>
        <Form.Select
          value={styleType}
          onChange={(e) => {
            const next = e.target.value as MessageStyle
            onStyleChange(next)
            onChange('')
          }}
        >
          <option value="">Seçiniz...</option>
          <option value="bilgilendirme">Bilgilendirme</option>
          <option value="pazarlama">Pazarlama</option>
          <option value="kutlama">Kutlama</option>
          <option value="destek">Destek</option>
        </Form.Select>
      </Form.Group>
      <Form.Group className="mb-3">
        <Form.Label>Mesaj Senaryosu</Form.Label>
        <Form.Select value={scenario} onChange={(e) => onChange(e.target.value as ScenarioType)} disabled={!styleType}>
          <option value="">{styleType ? 'Senaryo seçiniz...' : 'Önce mesaj tarzı seçin'}</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Form.Select>
      </Form.Group>
    </>
  )
}
