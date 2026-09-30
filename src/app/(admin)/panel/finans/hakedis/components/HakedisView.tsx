'use client'

import { useState, useEffect } from 'react'
import { Card, Nav, Tab } from 'react-bootstrap'
import HakedisDashboardView from './HakedisDashboardView'
import HakedisListView from './HakedisListView'
import HakedisOdemeView from './HakedisOdemeView'
import HakedisOnayView from './HakedisOnayView'
import HakedisRaporlarView from './HakedisRaporlarView'

type TabKey = 'dashboard' | 'liste' | 'odeme' | 'onay' | 'raporlar'

export default function HakedisView({ canManage = false }: { canManage?: boolean }) {
  const [activeKey, setActiveKey] = useState<TabKey>('dashboard')
  const [detailUserId, setDetailUserId] = useState<string | null>(null)
  const [detailPeriodId, setDetailPeriodId] = useState<string | null>(null)
  const [periodId, setPeriodId] = useState<string>('')
  useEffect(() => {
    if (periodId) return
    fetch('/api/finans/hakedis/periods')
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d) && d.length > 0) setPeriodId(d[0].id) })
  }, [periodId])

  return (
    <Card>
      <Card.Body className="p-0">
        <Tab.Container activeKey={activeKey} onSelect={(k) => k && setActiveKey(k as TabKey)}>
          <Nav variant="tabs" className="nav-tabs-custom nav-primary px-3 pt-3">
            <Nav.Item>
              <Nav.Link eventKey="dashboard">Hakediş Dashboard</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="liste">Hakediş Listesi</Nav.Link>
            </Nav.Item>
            {canManage && <><Nav.Item>
              <Nav.Link eventKey="odeme">Ödeme Merkezi</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="onay">Onay Merkezi</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="raporlar">Raporlar</Nav.Link>
            </Nav.Item></>}
          </Nav>
          <Tab.Content className="p-3">
            <Tab.Pane eventKey="dashboard">
              <HakedisDashboardView periodId={periodId} setPeriodId={setPeriodId} onNavigateToListe={() => setActiveKey('liste')} />
            </Tab.Pane>
            <Tab.Pane eventKey="liste">
              <HakedisListView canManage={canManage}
                periodId={periodId}
                setPeriodId={setPeriodId}
                onOpenDetail={(uid, pid) => { setDetailUserId(uid); setDetailPeriodId(pid) }}
                detailUserId={detailUserId}
                detailPeriodId={detailPeriodId}
                onCloseDetail={() => { setDetailUserId(null); setDetailPeriodId(null) }}
              />
            </Tab.Pane>
            {canManage && <><Tab.Pane eventKey="odeme">
              <HakedisOdemeView periodId={periodId} setPeriodId={setPeriodId} />
            </Tab.Pane>
            <Tab.Pane eventKey="onay">
              <HakedisOnayView periodId={periodId} setPeriodId={setPeriodId} />
            </Tab.Pane>
            <Tab.Pane eventKey="raporlar">
              <HakedisRaporlarView periodId={periodId} setPeriodId={setPeriodId} />
            </Tab.Pane></>}
          </Tab.Content>
        </Tab.Container>
      </Card.Body>
    </Card>
  )
}
