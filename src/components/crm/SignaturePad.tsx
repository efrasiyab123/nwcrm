'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from 'react-bootstrap'

// Finger/mouse signature on a canvas, returned as a PNG data URL (null when empty).
export default function SignaturePad({ label, onChange }: { label: string; onChange: (dataUrl: string | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const inked = useRef(false)
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    const c = canvas.current!
    const ratio = window.devicePixelRatio || 1
    c.width = c.offsetWidth * ratio
    c.height = c.offsetHeight * ratio
    const ctx = c.getContext('2d')!
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#111'
  }, [])

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = canvas.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    const ctx = canvas.current!.getContext('2d')!
    ctx.beginPath()
    ctx.moveTo(...point(e))
  }
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const ctx = canvas.current!.getContext('2d')!
    ctx.lineTo(...point(e))
    ctx.stroke()
    if (!inked.current) {
      inked.current = true
      setEmpty(false)
    }
  }
  const end = () => {
    if (!drawing.current) return
    drawing.current = false
    if (inked.current) onChange(canvas.current!.toDataURL('image/png'))
  }
  const clear = () => {
    const c = canvas.current!
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    inked.current = false
    setEmpty(true)
    onChange(null)
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-1">
        <span className="small fw-medium">{label}</span>
        <Button type="button" size="sm" variant="link" className="p-0" onClick={clear} disabled={empty}>
          Temizle
        </Button>
      </div>
      <canvas
        ref={canvas}
        aria-label={`${label} alanı`}
        className="w-100 border rounded bg-white"
        style={{ height: 140, touchAction: 'none', cursor: 'crosshair' }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
      />
      {empty && <div className="form-text">Parmakla veya fareyle imzalayın.</div>}
    </div>
  )
}
