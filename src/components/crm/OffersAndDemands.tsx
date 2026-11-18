'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Nav } from 'react-bootstrap'
import CustomerPropertyOffers from './CustomerPropertyOffers'
import CustomerDemands from './CustomerDemands'

/** One page, two sides of the customer: what they offer and what they are looking for. */
export default function OffersAndDemands() {
  const router = useRouter()
  const tab = useSearchParams().get('tab') === 'aranan' ? 'aranan' : 'sunulan'
  return (
    <>
      <Nav variant="tabs" activeKey={tab} className="mb-3" onSelect={(key) => router.replace(key === 'aranan' ? '?tab=aranan' : '?', { scroll: false })}>
        <Nav.Item>
          <Nav.Link eventKey="sunulan">Sunduğu mülkler</Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link eventKey="aranan">Aradığı mülkler</Nav.Link>
        </Nav.Item>
      </Nav>
      {tab === 'aranan' ? <CustomerDemands /> : <CustomerPropertyOffers />}
    </>
  )
}
