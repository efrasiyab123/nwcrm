'use client'

import { useState } from 'react'
import { Card, Nav, Tab } from 'react-bootstrap'
import CariDashboardView from './CariDashboardView'
import CariListView from './CariListView'
import CariEkstreView from './CariEkstreView'
import AcikFaturalarView from './AcikFaturalarView'
import YashlandirmaView from './YashlandirmaView'
import MutabakatView from './MutabakatView'
import CariHareketView from './CariHareketView'

type TabKey = 'ozet' | 'liste' | 'ekstre' | 'acik-faturalar' | 'yashlandirma' | 'mutabakat' | 'hareket'

export default function CariHesaplarView() {
  const [activeKey, setActiveKey] = useState<TabKey>('ozet')
  const [ekstreCariId, setEkstreCariId] = useState('')

  return (
    <Card>
      <Card.Body className="p-0">
        <Tab.Container activeKey={activeKey} onSelect={(k) => k && setActiveKey(k as TabKey)}>
          <Nav variant="tabs" className="nav-tabs-custom nav-primary px-3 pt-3">
            <Nav.Item>
              <Nav.Link eventKey="ozet">Özet</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="liste">Cari Listesi</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="ekstre">Cari Ekstre</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="acik-faturalar">Açık Faturalar</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="yashlandirma">Yaşlandırma Raporu</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="mutabakat">Mutabakat</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="hareket">Cari Hareket Girişi</Nav.Link>
            </Nav.Item>
          </Nav>
          <Tab.Content className="p-3">
            <Tab.Pane eventKey="ozet">
              <CariDashboardView onNavigateToListe={() => setActiveKey('liste')} />
            </Tab.Pane>
            <Tab.Pane eventKey="liste">
              <CariListView onNavigateToEkstre={(id) => { setEkstreCariId(id); setActiveKey('ekstre') }} />
            </Tab.Pane>
            <Tab.Pane eventKey="ekstre">
              <CariEkstreView initialCashCariId={ekstreCariId} />
            </Tab.Pane>
            <Tab.Pane eventKey="acik-faturalar">
              <AcikFaturalarView />
            </Tab.Pane>
            <Tab.Pane eventKey="yashlandirma">
              <YashlandirmaView />
            </Tab.Pane>
            <Tab.Pane eventKey="mutabakat">
              <MutabakatView />
            </Tab.Pane>
            <Tab.Pane eventKey="hareket">
              <CariHareketView onSaved={() => {}} />
            </Tab.Pane>
          </Tab.Content>
        </Tab.Container>
      </Card.Body>
    </Card>
  )
}
