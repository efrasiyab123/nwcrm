'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Badge, Button, Form, Modal } from 'react-bootstrap'
import Link from 'next/link'
import { toast } from 'react-toastify'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { REMINDER_MINUTES, type DueReminder } from '@/lib/reminder-rules'
import { disableDeviceReminders, withReminderTimeout } from '@/lib/reminder-browser'
type Data = { userId: string; minutes: number; publicKey: string | null; workerHealthy: boolean; items: DueReminder[] }
async function json(url: string, init?: RequestInit) {
  const r = await fetch(url, { cache: 'no-store', ...init })
  const d = await r.json()
  if (!r.ok) throw new Error(d.error || 'İşlem başarısız')
  return d
}
export default function ReminderCenter() {
  const [open, setOpen] = useState(false),
    [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(''),
    [enabled, setEnabled] = useState(false),
    [busy, setBusy] = useState(false),
    [sound, setSound] = useState(false),
    [supported, setSupported] = useState(false),
    [permission, setPermission] = useState('default')
  const audio = useRef<AudioContext | null>(null),
    live = useRef(true),
    userRef = useRef('')
  const soundRef = useRef(false)
  const beep = useCallback(() => {
    const ctx = audio.current
    if (!ctx || ctx.state !== 'running') return
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.frequency.setValueAtTime(740, ctx.currentTime)
    osc.frequency.setValueAtTime(980, ctx.currentTime + 0.15)
    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
    osc.start()
    osc.stop(ctx.currentTime + 0.55)
    osc.onended = () => {
      osc.disconnect()
      gain.disconnect()
    }
  }, [])
  const wakeAudio = useCallback(async () => {
    if (!audio.current) audio.current = new AudioContext()
    await audio.current.resume()
  }, [])
  const refresh = useCallback(async () => {
    try {
      const next: Data = await json('/api/reminders')
      if (!live.current) return
      if (userRef.current !== next.userId) {
        userRef.current = next.userId
        const saved = localStorage.getItem(`crm-reminder-sound:${next.userId}`) === 'true'
        soundRef.current = saved
        setSound(saved)
      }
      setData(next)
      setError('')
      if (document.visibilityState !== 'visible') return
      const show = () => {
        const storageKey = `crm-reminder-seen:${next.userId}`
        let seen: Record<string, number> = {}
        try {
          seen = JSON.parse(localStorage.getItem(storageKey) || '{}')
        } catch {}
        const cutoff = Date.now() - 2 * 86400000
        seen = Object.fromEntries(Object.entries(seen).filter(([, time]) => typeof time === 'number' && time > cutoff))
        const fresh = next.items.filter((item) => !seen[item.key])
        if (!fresh.length) return
        fresh.forEach((item) => {
          seen[item.key] = Date.now()
        })
        localStorage.setItem(storageKey, JSON.stringify(seen))
        if (soundRef.current) beep()
        toast.info(
          <div>
            <strong>{fresh.length === 1 ? fresh[0].title : `${fresh.length} görev için hatırlatma`}</strong>
            <div>
              <Link href={fresh[0].url}>Takvimde gör</Link>
            </div>
          </div>,
          { autoClose: 10000 },
        )
      }
      if (navigator.locks) await navigator.locks.request('crm-reminder-toast', show)
      else show()
    } catch (e) {
      if (live.current) setError(e instanceof Error ? e.message : 'Hatırlatmalar yüklenemedi')
    }
  }, [beep])
  const checkDevice = useCallback(async () => {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window) || !window.isSecureContext) {
      setSupported(false)
      return
    }
    setSupported(true)
    setPermission(Notification.permission)
    const reg = await navigator.serviceWorker.getRegistration('/crm-reminders-sw.js')
    const sub = await reg?.pushManager.getSubscription()
    if (!sub) {
      setEnabled(false)
      return
    }
    const result = await json('/api/reminders/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', endpoint: sub.endpoint }),
    })
    setEnabled(result.enabled && Notification.permission === 'granted')
  }, [])
  useEffect(() => {
    live.current = true
    void refresh()
    void checkDevice().catch(() => {})
    const timer = setInterval(() => void refresh(), 30000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void refresh()
        void checkDevice().catch(() => {})
      }
    }
    const onGesture = () => {
      if (soundRef.current) void wakeAudio().catch(() => {})
    }
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'CRM_REMINDER') void refresh()
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === `crm-reminder-sound:${userRef.current}`) {
        soundRef.current = event.newValue === 'true'
        setSound(soundRef.current)
      }
    }
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
    document.addEventListener('pointerdown', onGesture)
    document.addEventListener('keydown', onGesture)
    navigator.serviceWorker?.addEventListener('message', onMessage)
    return () => {
      live.current = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('pointerdown', onGesture)
      document.removeEventListener('keydown', onGesture)
      navigator.serviceWorker?.removeEventListener('message', onMessage)
      window.removeEventListener('storage', onStorage)
    }
  }, [refresh, checkDevice, wakeAudio])
  async function togglePush() {
    setBusy(true)
    setError('')
    try {
      if (enabled) {
        await disableDeviceReminders()
        setEnabled(false)
        return
      }
      if (!data?.publicKey) throw new Error('Cihaz bildirimi sunucuda henüz hazırlanmadı.')
      const result = await withReminderTimeout(
        Notification.requestPermission(),
        'Tarayıcı bildirim izni yanıtlanmadı. İzin penceresini kontrol edin veya bu sayfayı Chrome / Edge’de açın.',
      )
      setPermission(result)
      if (result !== 'granted') throw new Error('Bildirim izni verilmedi. Tarayıcının site ayarlarından izin verebilirsiniz.')
      await navigator.serviceWorker.register('/crm-reminders-sw.js', { scope: '/' })
      const registration = await withReminderTimeout(
        navigator.serviceWorker.ready,
        'Bildirim servisi başlatılamadı. Sayfayı yenileyip tekrar deneyin.',
      )
      const existing = await registration.pushManager.getSubscription()
      // Recreate with the current application key, e.g. after changing environments.
      if (existing) await existing.unsubscribe()
      const key = Uint8Array.from(atob(data.publicKey.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
      try {
        await json('/api/reminders/push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(subscription.toJSON()),
        })
      } catch (e) {
        await subscription.unsubscribe()
        throw e
      }
      setEnabled(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Cihaz bildirimi açılamadı')
    } finally {
      setBusy(false)
    }
  }
  async function toggleSound() {
    try {
      if (!data) return
      const next = !sound
      if (next) {
        await wakeAudio()
        beep()
      }
      soundRef.current = next
      setSound(next)
      localStorage.setItem(`crm-reminder-sound:${data.userId}`, String(next))
    } catch {
      setError('Ses başlatılamadı. Bu sayfada ses oynatmaya izin verin.')
    }
  }
  async function setMinutes(minutes: number) {
    setBusy(true)
    try {
      await json('/api/reminders', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ minutes }) })
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="topbar-item">
        <button
          type="button"
          className="topbar-button position-relative"
          aria-label="Görev hatırlatmaları"
          title="Görev hatırlatmaları"
          onClick={() => {
            setOpen(true)
            void refresh()
            void checkDevice().catch(() => {})
          }}>
          <IconifyIcon icon="solar:alarm-broken" className="fs-24" />
          {!!data?.items.length && (
            <Badge bg="danger" pill className="position-absolute top-0 end-0">
              {data.items.length}
            </Badge>
          )}
        </button>
      </div>
      <Modal show={open} onHide={() => !busy && setOpen(false)} centered scrollable>
        <Modal.Header closeButton={!busy}>
          <Modal.Title>Görev hatırlatmaları</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted">Size atanmış, saati belirlenmiş görevler için erken uyarı ve zamanı geldiğinde hatırlatma.</p>
          {error && (
            <Alert variant="danger">
              {error}
              <Button variant="link" size="sm" onClick={() => void refresh()}>
                Yenile
              </Button>
            </Alert>
          )}
          <Form.Group controlId="reminder-minutes" className="mb-4">
            <Form.Label>Ne kadar önce hatırlatılsın?</Form.Label>
            <Form.Select disabled={!data || busy} value={data?.minutes || 15} onChange={(e) => void setMinutes(Number(e.target.value))}>
              {REMINDER_MINUTES.map((m) => (
                <option key={m} value={m}>
                  {m} dakika önce
                </option>
              ))}
            </Form.Select>
          </Form.Group>
          <div className="border rounded p-3 mb-3">
            <h5>Cihaz bildirimi</h5>
            <p className="small text-muted">CRM sekmesi kapalıyken de bildirim alın. Her cihazda ayrı açılır.</p>
            {!supported ? (
              <Alert variant="warning">
                Bu tarayıcı cihaz bildirimlerini desteklemiyor. Chrome, Edge veya Firefox ile deneyin. iPhone/iPad’de siteyi ana ekrana ekleyip oradan
                açın.
              </Alert>
            ) : (
              <Button
                disabled={busy || !data?.publicKey || permission === 'denied'}
                variant={enabled ? 'outline-secondary' : 'primary'}
                onClick={togglePush}>
                {enabled ? 'Bu cihazda bildirimleri kapat' : 'Bu cihazda bildirimleri aç'}
              </Button>
            )}
            {permission === 'denied' && <p className="small text-danger mt-2">Bildirim izni engellenmiş. Tarayıcı site ayarlarından izin verin.</p>}
            {data && !data.publicKey && <p className="small text-warning mt-2">Sunucuda cihaz bildirimi kurulumu bekleniyor.</p>}
            {data?.publicKey && !data.workerHealthy && (
              <p className="small text-warning mt-2">
                Hatırlatma servisi çalışmıyor veya henüz ilk kontrolünü yapmadı. Kapalı sekmeye gönderim için servis çalışmalı.
              </p>
            )}
            {enabled && <p className="small text-success mt-2 mb-0">Bu cihaz için bildirimler açık.</p>}
          </div>
          <div className="border rounded p-3 mb-4">
            <h5>Panel açıkken ses</h5>
            <Form.Check
              type="switch"
              id="reminder-sound"
              label="Yaklaşan görevlerde ses çal"
              disabled={!data}
              checked={sound}
              onChange={() => void toggleSound()}
            />
            <Button
              variant="link"
              size="sm"
              onClick={async () => {
                try {
                  await wakeAudio()
                  beep()
                } catch {
                  setError('Ses başlatılamadı')
                }
              }}>
              Sesi dene
            </Button>
            <p className="small text-muted mb-0">
              Sayfayı yeniden açtıktan sonra bir kez tıklamanız gerekebilir. Kapalı tarayıcıdaki bildirim sesi cihazınızın bildirim ve sessiz mod
              ayarlarına bağlıdır.
            </p>
          </div>
          <h5>Yaklaşan / zamanı gelen görevler</h5>
          {!data ? (
            <p>Yükleniyor…</p>
          ) : !data.items.length ? (
            <p className="small text-muted">Seçtiğiniz süre içinde hatırlatılacak göreviniz yok.</p>
          ) : (
            data.items.map((item) => (
              <Link className="d-block border rounded p-3 mb-2 text-reset" key={item.key} href={item.url} onClick={() => setOpen(false)}>
                <strong className="d-block">{item.title}</strong>
                <small>
                  {item.stage === 'due' ? 'Zamanı geldi' : 'Yaklaşıyor'} · {new Date(item.dueDate).toLocaleString('tr-TR')}
                </small>
              </Link>
            ))
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" disabled={busy} onClick={() => setOpen(false)}>
            Kapat
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
