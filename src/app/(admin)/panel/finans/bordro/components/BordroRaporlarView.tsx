'use client'

import { Card, ListGroup } from 'react-bootstrap'
import Link from 'next/link'

type TabKey = 'ozet' | 'liste' | 'odeme'

const REPORT_LINKS: { label: string; path: string; tabKey?: TabKey; desc: string }[] = [
  { label: 'Personel bazlı bordro raporu (dönem)', path: '/panel/finans/bordro/liste', tabKey: 'liste', desc: 'Dönem seçerek personel bazlı bordro listesi' },
  { label: 'Toplam bordro maliyeti (dönem)', path: '/panel/finans/bordro', tabKey: 'ozet', desc: 'Dashboard üst kutularda dönem özeti' },
  { label: 'Ödenmeyen bordrolar (borç listesi)', path: '/panel/finans/bordro/odeme', tabKey: 'odeme', desc: 'Ödeme ekranında kalan borçlar' },
  { label: 'Prim raporu (Closing kaynaklı)', path: '/panel/finans/satis-kapama', desc: 'Satış Kapama & Prim modülü' },
  { label: 'Avans mahsup raporu', path: '/panel/finans/bordro/liste', tabKey: 'liste', desc: 'Bordro listesi / kesinti kalemleri' },
  { label: 'Masraf iade raporu', path: '/panel/finans/bordro/liste', tabKey: 'liste', desc: 'Bordro kalemleri içinde masraf iadeleri' },
]

type Props = { onNavigateToTab?: (tab: TabKey) => void }

export default function BordroRaporlarView({ onNavigateToTab }: Props = {}) {
  return (
    <Card>
      <Card.Body>
        <h5 className="card-title mb-3">Bordro Raporları</h5>
        <p className="text-muted small mb-4">
          Aşağıdaki raporlar ilgili sekmelere veya sayfalara gider. İleride PDF/Excel export eklenebilir.
        </p>
        <ListGroup variant="flush">
          {REPORT_LINKS.map((r) => (
            <ListGroup.Item key={r.label} className="px-0">
              {onNavigateToTab && r.tabKey ? (
                <button type="button" className="btn btn-link link-primary fw-medium p-0 border-0 text-start" onClick={() => onNavigateToTab(r.tabKey!)}>
                  {r.label}
                </button>
              ) : (
                <Link href={r.path} className="fw-medium">
                  {r.label}
                </Link>
              )}
              <p className="text-muted small mb-0">{r.desc}</p>
            </ListGroup.Item>
          ))}
        </ListGroup>
      </Card.Body>
    </Card>
  )
}
