'use client'
import { useState } from 'react'
import { Button, Form } from 'react-bootstrap'
const labels: Record<string, string> = {
  title: 'Başlık',
  city: 'Şehir',
  district: 'İlçe',
  neighborhood: 'Mahalle',
  address: 'Adres',
  propertyType: 'Tür',
  type: 'Sale / Rent',
  price: 'Fiyat',
  currency: 'Para birimi',
  description: 'Açıklama',
  rooms: 'Oda',
  sqftGross: 'Brüt m²',
  sqftNet: 'Net m²',
}
export default function AssistantDraftEditor({
  fields,
  disabled,
  revise,
}: {
  fields: Record<string, string>
  disabled: boolean
  revise: (fields: Record<string, string>) => void
}) {
  const [open, setOpen] = useState(false),
    [values, setValues] = useState(fields)
  return (
    <>
      <Button variant="link" size="sm" disabled={disabled} onClick={() => setOpen(!open)}>
        Bilgileri düzenle
      </Button>
      {open && (
        <div className="row g-2 mt-1">
          {Object.entries(labels).map(([key, label]) => (
            <div key={key} className={key === 'description' ? 'col-12' : 'col-sm-6'}>
              <Form.Label className="small">
                {label}
                <Form.Control
                  as={key === 'description' ? 'textarea' : 'input'}
                  value={values[key] || ''}
                  maxLength={1000}
                  disabled={disabled}
                  onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                />
              </Form.Label>
            </div>
          ))}
          <div>
            <Button size="sm" disabled={disabled} onClick={() => revise(values)}>
              Önizlemeyi güncelle
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
