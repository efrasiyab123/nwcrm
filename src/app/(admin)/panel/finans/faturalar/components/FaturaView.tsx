'use client'

import { useState } from 'react'
import { Card, Nav, Tab } from 'react-bootstrap'
import FaturaDashboardView from './FaturaDashboardView'
import FaturaListView from './FaturaListView'
import FaturaOlusturView from './FaturaOlusturView'
import MakbuzListView from './MakbuzListView'
import MakbuzOlusturView from './MakbuzOlusturView'

type TabKey = 'ozet' | 'fatura-liste' | 'fatura-olustur' | 'makbuz-liste' | 'makbuz-olustur'

export default function FaturaView() {
  const [activeKey, setActiveKey] = useState<TabKey>('ozet')

  return (
    <Card>
      <Card.Body className="p-0">
        <Tab.Container activeKey={activeKey} onSelect={(k) => k && setActiveKey(k as TabKey)}>
          <Nav variant="tabs" className="nav-tabs-custom nav-primary px-3 pt-3">
            <Nav.Item>
              <Nav.Link eventKey="ozet">Özet</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="fatura-liste">Fatura Listesi</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="fatura-olustur">Fatura Oluştur</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="makbuz-liste">Makbuz Listesi</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="makbuz-olustur">Makbuz Oluştur</Nav.Link>
            </Nav.Item>
          </Nav>
          <Tab.Content className="p-3">
            <Tab.Pane eventKey="ozet">
              <FaturaDashboardView onNavigateToFaturaListe={() => setActiveKey('fatura-liste')} onNavigateToMakbuz={() => setActiveKey('makbuz-olustur')} />
            </Tab.Pane>
            <Tab.Pane eventKey="fatura-liste">
              <FaturaListView onNavigateToCreate={() => setActiveKey('fatura-olustur')} />
            </Tab.Pane>
            <Tab.Pane eventKey="fatura-olustur">
              <FaturaOlusturView onSaved={() => setActiveKey('fatura-liste')} />
            </Tab.Pane>
            <Tab.Pane eventKey="makbuz-liste">
              <MakbuzListView onNavigateToCreate={() => setActiveKey('makbuz-olustur')} />
            </Tab.Pane>
            <Tab.Pane eventKey="makbuz-olustur">
              <MakbuzOlusturView onSaved={() => setActiveKey('makbuz-liste')} />
            </Tab.Pane>
          </Tab.Content>
        </Tab.Container>
      </Card.Body>
    </Card>
  )
}
