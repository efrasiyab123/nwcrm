'use client'

import { useState } from 'react'
import { Card, Nav, Tab, Button } from 'react-bootstrap'
import SozlesmeListView from './SozlesmeListView'
import SozlesmeNewView from './SozlesmeNewView'
import SozlesmeRemindersView from './SozlesmeRemindersView'
import AddCariModal from '../../components/AddCariModal'
import DocumentCenter from './DocumentCenter'

type TabKey = 'pdf' | 'liste' | 'yeni' | 'hatirlatmalar'

export default function SozlesmelerView({ canManageOffice = false }: { canManageOffice?: boolean }) {
  const [activeKey, setActiveKey] = useState<TabKey>('pdf')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [showAddCari, setShowAddCari] = useState(false)
  const [cariRefreshKey, setCariRefreshKey] = useState(0)

  return (
    <Card>
      <Card.Body className="p-0">
        <Tab.Container activeKey={activeKey} onSelect={(k) => k && setActiveKey(k as TabKey)}>
          <div className="d-flex justify-content-between align-items-center px-3 pt-3">
            <Nav variant="tabs" className="nav-tabs-custom nav-primary">
              <Nav.Item>
                <Nav.Link eventKey="pdf">Belge Oluştur</Nav.Link>
              </Nav.Item>
              {canManageOffice && (
                <>
                  <Nav.Item>
                    <Nav.Link eventKey="liste">Sözleşme Listesi</Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="yeni">Yeni Sözleşme</Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="hatirlatmalar">Takvim / Hatırlatmalar</Nav.Link>
                  </Nav.Item>
                </>
              )}
            </Nav>
            {canManageOffice && (
              <Button variant="outline-primary" size="sm" onClick={() => setShowAddCari(true)}>
                Cari Ekle
              </Button>
            )}
          </div>
          <Tab.Content className="p-3">
            <Tab.Pane eventKey="pdf">
              <DocumentCenter />
            </Tab.Pane>
            {canManageOffice && (
              <>
                <Tab.Pane eventKey="liste">
                  <SozlesmeListView
                    onOpenDetail={(id) => setDetailId(id)}
                    detailId={detailId}
                    onCloseDetail={() => setDetailId(null)}
                    onSaved={() => setDetailId(null)}
                    cariRefreshKey={cariRefreshKey}
                  />
                </Tab.Pane>
                <Tab.Pane eventKey="yeni">
                  <SozlesmeNewView
                    onSaved={(id) => {
                      setDetailId(id)
                      setActiveKey('liste')
                    }}
                    cariRefreshKey={cariRefreshKey}
                  />
                </Tab.Pane>
                <Tab.Pane eventKey="hatirlatmalar">
                  <SozlesmeRemindersView
                    onOpenContract={(id) => {
                      setDetailId(id)
                      setActiveKey('liste')
                    }}
                  />
                </Tab.Pane>
              </>
            )}
          </Tab.Content>
        </Tab.Container>
      </Card.Body>
      <AddCariModal
        show={showAddCari}
        onHide={() => setShowAddCari(false)}
        onSuccess={() => {
          setShowAddCari(false)
          setCariRefreshKey((k) => k + 1)
        }}
      />
    </Card>
  )
}
