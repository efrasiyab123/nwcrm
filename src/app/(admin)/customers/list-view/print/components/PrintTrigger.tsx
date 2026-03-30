'use client'

import { useEffect } from 'react'
import { Button } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import Link from 'next/link'

export default function PrintTrigger() {
  useEffect(() => {
    const style = document.createElement('style')
    style.id = 'print-customer-list-style'
    style.textContent = `
      @media print {
        body * { visibility: hidden; }
        #print-area, #print-area * { visibility: visible; }
        #print-area {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          padding: 0;
          font-size: 11px;
        }
        .no-print { display: none !important; }
      }
    `
    if (!document.getElementById(style.id)) document.head.appendChild(style)
    return () => {
      const s = document.getElementById(style.id)
      if (s) s.remove()
    }
  }, [])

  const handlePrint = () => window.print()

  return (
    <div className="no-print d-flex gap-2 align-items-center mb-3">
      <Button variant="primary" onClick={handlePrint}>
        <IconifyIcon icon="solar:printer-minimalistic-bold" className="me-1" />
        Yazdır
      </Button>
      <Button variant="outline-secondary" asChild>
        <Link href="/customers/list-view">Listeye dön</Link>
      </Button>
    </div>
  )
}
