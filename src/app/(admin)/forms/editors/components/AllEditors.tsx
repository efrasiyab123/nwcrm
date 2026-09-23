'use client'
import { useState } from 'react'
import ComponentContainerCard from '@/components/ComponentContainerCard'

export default function AllEditors() {
  const [value, setValue] = useState('Notunuzu buraya yazabilirsiniz.')
  return <ComponentContainerCard id="note-editor-card" title="Metin düzenleyici" description="Serbest metin ve not önizlemesi.">
    <label htmlFor="note-editor" className="form-label">Not</label>
    <textarea id="note-editor" className="form-control" rows={10} value={value} onChange={event => setValue(event.target.value)} />
    <div className="border rounded p-3 mt-3" style={{whiteSpace:'pre-wrap'}} aria-label="Not önizlemesi">{value}</div>
  </ComponentContainerCard>
}
