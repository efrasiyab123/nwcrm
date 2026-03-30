'use client'

import { useState } from 'react'
import { Card, Nav, Tab } from 'react-bootstrap'
import BordroDashboardView from './BordroDashboardView'
import BordroDonemlerView from './BordroDonemlerView'
import BordroOlusturView from './BordroOlusturView'
import BordroListView from './BordroListView'
import BordroDetayView from './BordroDetayView'
import BordroOnayView from './BordroOnayView'
import BordroOdemeView from './BordroOdemeView'
import BordroRaporlarView from './BordroRaporlarView'

type TabKey = 'ozet' | 'donemler' | 'olustur' | 'liste' | 'detay' | 'onay' | 'odeme' | 'raporlar'

export default function BordroView() {
  const [activeKey, setActiveKey] = useState<TabKey>('ozet')
  const [selectedPayrollId, setSelectedPayrollId] = useState<string | null>(null)

  const openDetail = (id: string) => {
    setSelectedPayrollId(id)
    setActiveKey('detay')
  }

  return (
    <Card>
      <Card.Body className="p-0">
        <Tab.Container activeKey={activeKey} onSelect={(k) => k && setActiveKey(k as TabKey)}>
          <Nav variant="tabs" className="nav-tabs-custom nav-primary px-3 pt-3">
            <Nav.Item>
              <Nav.Link eventKey="ozet">Özet</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="donemler">Dönemler</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="olustur">Bordro Oluştur</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="liste">Bordro Listesi</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="detay">Bordro Detayı</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="onay">Onay Merkezi</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="odeme">Ödeme</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="raporlar">Raporlar</Nav.Link>
            </Nav.Item>
          </Nav>
          <Tab.Content className="p-3">
            <Tab.Pane eventKey="ozet">
              <BordroDashboardView
                onNavigateToCreate={() => setActiveKey('olustur')}
                onNavigateToList={() => setActiveKey('liste')}
                onSelectPayroll={openDetail}
              />
            </Tab.Pane>
            <Tab.Pane eventKey="donemler">
              <BordroDonemlerView onSelectPeriod={(periodId) => setActiveKey('liste')} />
            </Tab.Pane>
            <Tab.Pane eventKey="olustur">
              <BordroOlusturView />
            </Tab.Pane>
            <Tab.Pane eventKey="liste">
              <BordroListView
                onSelectDetail={openDetail}
                onNavigateToCreate={() => setActiveKey('olustur')}
              />
            </Tab.Pane>
            <Tab.Pane eventKey="detay">
              {selectedPayrollId ? (
                <BordroDetayView payrollId={selectedPayrollId} onBackToList={() => setActiveKey('liste')} />
              ) : (
                <Card>
                  <Card.Body>
                    <p className="text-muted mb-3">Detay görmek için &quot;Bordro Listesi&quot; sekmesinden bir bordro seçin.</p>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveKey('liste')}>
                      Bordro Listesine Git
                    </button>
                  </Card.Body>
                </Card>
              )}
            </Tab.Pane>
            <Tab.Pane eventKey="onay">
              <BordroOnayView />
            </Tab.Pane>
            <Tab.Pane eventKey="odeme">
              <BordroOdemeView />
            </Tab.Pane>
            <Tab.Pane eventKey="raporlar">
              <BordroRaporlarView onNavigateToTab={(tab) => setActiveKey(tab)} />
            </Tab.Pane>
          </Tab.Content>
        </Tab.Container>
      </Card.Body>
    </Card>
  )
}
