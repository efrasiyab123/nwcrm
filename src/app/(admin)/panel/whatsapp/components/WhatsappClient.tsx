'use client'

import { useCallback, useEffect, useState } from 'react'
import { Tab, Tabs } from 'react-bootstrap'
import type { Carousel, MessageLog, WhatsappSettings } from './types'
import SendPanel from './SendPanel'
import TestSendPanel from './TestSendPanel'
import CarouselManager from './CarouselManager'
import SettingsPanel from './SettingsPanel'
import LogsPanel from './LogsPanel'
import CampaignsPanel from './CampaignsPanel'

export default function WhatsappClient() {
  const [activeTab, setActiveTab] = useState('send')
  const [carousels, setCarousels] = useState<Carousel[]>([])
  const [logs, setLogs] = useState<MessageLog[]>([])
  const [logPage, setLogPage] = useState(1)
  const [logTotalPages, setLogTotalPages] = useState(1)
  const [settings, setSettings] = useState<WhatsappSettings | null>(null)

  const loadCarousels = useCallback(async () => {
    const res = await fetch('/api/whatsapp/carousels', { cache: 'no-store' })
    const data = (await res.json().catch(() => ({}))) as { items?: Carousel[] }
    setCarousels(Array.isArray(data.items) ? data.items : [])
  }, [])

  const loadLogs = useCallback(async (params?: { page?: number; q?: string; status?: string; mode?: string }) => {
    const qs = new URLSearchParams()
    qs.set('page', String(params?.page || 1))
    qs.set('limit', '50')
    if (params?.q) qs.set('q', params.q)
    if (params?.status) qs.set('status', params.status)
    if (params?.mode) qs.set('mode', params.mode)
    const res = await fetch(`/api/whatsapp/logs?${qs.toString()}`, { cache: 'no-store' })
    const data = (await res.json().catch(() => ({}))) as { items?: MessageLog[]; pagination?: { page?: number; totalPages?: number } }
    setLogs(Array.isArray(data.items) ? data.items : [])
    setLogPage(Number(data.pagination?.page || 1))
    setLogTotalPages(Number(data.pagination?.totalPages || 1))
  }, [])

  const loadSettings = useCallback(async () => {
    const res = await fetch('/api/whatsapp/settings', { cache: 'no-store' })
    const data = (await res.json().catch(() => null)) as WhatsappSettings | null
    setSettings(data)
  }, [])

  useEffect(() => {
    loadCarousels().catch(() => undefined)
    loadLogs().catch(() => undefined)
    loadSettings().catch(() => undefined)
  }, [loadCarousels, loadLogs, loadSettings])

  return (
    <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'send')} className="mb-3" mountOnEnter>
      <Tab eventKey="send" title="Gönder">
        <SendPanel templates={carousels} settings={settings} onSent={loadLogs} />
      </Tab>
      <Tab eventKey="test" title="Hızlı Test">
        <TestSendPanel settings={settings} onSent={loadLogs} />
      </Tab>
      <Tab eventKey="carousels" title="Şablonlar">
        <CarouselManager carousels={carousels} defaultLanguage={settings?.defaultLanguage || 'tr'} onChange={loadCarousels} />
      </Tab>
      <Tab eventKey="settings" title="Ayarlar">
        <SettingsPanel settings={settings} onSaved={loadSettings} />
      </Tab>
      <Tab eventKey="logs" title="Geçmiş">
        <LogsPanel logs={logs} page={logPage} totalPages={logTotalPages} onRefresh={loadLogs} />
      </Tab>
      <Tab eventKey="campaigns" title="Kampanyalar">
        <CampaignsPanel />
      </Tab>
    </Tabs>
  )
}
