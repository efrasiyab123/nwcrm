'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Form, Spinner, Alert } from 'react-bootstrap'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { safeAssistantDestination } from '@/lib/crm-assistant-navigation'
import Image from 'next/image'
import type { ChatEntry } from '@/lib/crm-assistant-conversations'
import styles from './AssistantPanel.module.css'

type Chat = { id: string; title: string; messages: ChatEntry[]; status: string; startedAt: string | null }
type Summary = { id: string; title: string; updatedAt: string; status: string }
type Photo = { id: string; originalName: string }
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void; abort: () => void }
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
const examples = ['Hocacihan daire isteyen müşterileri bul', 'Yarın 17:00 için ekip toplantısı planla', 'Yaklaşan işlerimi göster', 'Yeni müşteri kaydetmek istiyorum']
const photoUrl = (id: string) => `/api/crm/assistant/attachments?id=${encodeURIComponent(id)}`
const emptyEntries: ChatEntry[] = []
async function api(path: string, init?: RequestInit) {
  const response = await fetch(`/api/crm/assistant${path}`, { cache: 'no-store', ...init })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'İstek tamamlanamadı.')
  return data
}

export default function AssistantPanel() {
  const router = useRouter()
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState('')
  const [chat, setChat] = useState<Chat | null>(null)
  const [chats, setChats] = useState<Summary[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [listening, setListening] = useState(false)
  const [voiceHelp, setVoiceHelp] = useState(false)
  const selected = useRef<string | null>(null)
  const inFlight = useRef(false)
  const recognition = useRef<Recognition | null>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const conversation = useRef<HTMLDivElement>(null)
  const busy = chat?.status === 'running'
  const disabled = busy || sending || loading || uploading || listening
  const entries = chat?.messages || emptyEntries
  const close = () => { recognition.current?.abort(); setShow(false); launcher.current?.focus() }
  const refreshList = useCallback(async (before?: string) => {
    const data = await api(`/conversations${before ? `?before=${encodeURIComponent(before)}` : ''}`)
    setChats(items => before ? [...items, ...data.conversations.filter((c: Summary) => !items.some(item => item.id === c.id))] : data.conversations)
    setNext(data.next)
    return data.conversations as Summary[]
  }, [])
  const loadChat = useCallback(async (id: string) => {
    const data = await api(`/conversations?id=${encodeURIComponent(id)}`)
    if (selected.current === id) { setChat(data.conversation); setPhotos(data.attachments || []) }
  }, [])
  async function choose(id: string) {
    if (uploading || loading) return
    recognition.current?.abort(); selected.current = id; setChat(null); setPhotos([]); setMessage(''); setError(''); setLoading(true); setHistoryOpen(false)
    try { await loadChat(id) } catch (e) { setError((e as Error).message) } finally { setLoading(false) }
  }
  async function newChat() {
    if (loading || uploading) return
    recognition.current?.abort(); setLoading(true); setError('')
    try {
      const data = await api('/conversations', { method: 'POST' })
      selected.current = data.conversation.id; setChat(data.conversation); setPhotos([]); setMessage(''); setHistoryOpen(false)
      await refreshList()
    } catch (e) { setError((e as Error).message) } finally { setLoading(false) }
  }
  useEffect(() => () => recognition.current?.abort(), [])
  useEffect(() => {
    if (!show || selected.current) return
    let cancelled = false
    setLoading(true)
    void (async () => {
      try {
        const items = await refreshList()
        if (cancelled) return
        if (items.length) { selected.current = items[0].id; await loadChat(items[0].id) }
        else { const data = await api('/conversations', { method: 'POST' }); if (!cancelled) { selected.current = data.conversation.id; setChat(data.conversation); await refreshList() } }
      } catch (e) { if (!cancelled) setError((e as Error).message) } finally { if (!cancelled) setLoading(false) }
    })()
    return () => { cancelled = true }
  }, [show, refreshList, loadChat])
  useEffect(() => { if (show && !disabled) input.current?.focus() }, [show, disabled])
  useEffect(() => {
    if (show && conversation.current) conversation.current.scrollTop = conversation.current.scrollHeight
  }, [show, entries, busy, error])
  useEffect(() => {
    if (!chat?.startedAt || chat.status !== 'running') return
    const start = Date.parse(chat.startedAt)
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)))
    tick(); const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [chat?.startedAt, chat?.status])
  const pendingId = chat?.status === 'running' ? chat.id : null
  useEffect(() => {
    if (!pendingId || sending) return
    let cancelled = false, timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try { await loadChat(pendingId) } catch (e) { if (!cancelled) setError((e as Error).message) }
      if (!cancelled) timer = setTimeout(poll, 2500)
    }
    timer = setTimeout(poll, 1500)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [pendingId, sending, loadChat])

  async function send(text: string, token?: string) {
    if (!chat || disabled || inFlight.current || (!token && !text.trim())) return
    inFlight.current = true; setSending(true); setError(''); setElapsed(0)
    const id = chat.id, requestId = crypto.randomUUID()
    setChat({ ...chat, status: 'running', startedAt: new Date().toISOString(), messages: [...entries.map(e => !token && e.draft ? { ...e, cancelled: true } : e), { role: 'user', content: token ? 'Taslağı kaydet.' : text, photos: photos.map(p => ({ id: p.id, name: p.originalName })) }] })
    if (!token) setMessage('')
    try {
      const data = await api('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: id, requestId, ...(token ? { confirmToken: token } : { message: text }) }), signal: AbortSignal.timeout(185000) })
      if (selected.current === id) setChat(data.conversation)
      await loadChat(id); await refreshList()
      if (selected.current === id && safeAssistantDestination(data.navigateTo)) router.push(data.navigateTo)
    } catch (e) {
      if (selected.current === id) {
        setError(e instanceof Error && e.name === 'TimeoutError' ? 'Yanıt bekleniyor. Sonucu geçmişten kontrol ediyoruz; işlem yeniden gönderilmiyor.' : (e as Error).message)
        try { await loadChat(id) } catch { /* Keep the pending entry and poll after connection recovers. */ }
      }
    } finally { inFlight.current = false; setSending(false) }
  }
  async function cancelDraft(token: string) {
    if (!chat) return
    try { await api('/conversations', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: chat.id, token }) }); await loadChat(chat.id) } catch (e) { setError((e as Error).message) }
  }
  async function upload(files: FileList | File[] | null) {
    if (!chat || !files?.length || disabled) return
    const id = chat.id; setUploading(true); setError('')
    try {
      for (const file of Array.from(files)) {
        if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name}: en fazla 10 MB olabilir.`)
        const form = new FormData(); form.set('conversationId', id); form.set('file', file)
        await api('/attachments', { method: 'POST', body: form })
      }
    } catch (e) { setError((e as Error).message) } finally { await loadChat(id).catch(() => {}); setUploading(false); if (fileInput.current) fileInput.current.value = '' }
  }
  async function removePhoto(id: string) {
    if (!chat || disabled) return
    setUploading(true)
    try { await api(`/attachments?id=${encodeURIComponent(id)}`, { method: 'DELETE' }); await loadChat(chat.id) } catch (e) { setError((e as Error).message) } finally { setUploading(false) }
  }
  function startVoice() {
    const w = window as SpeechWindow, Constructor = w.SpeechRecognition || w.webkitSpeechRecognition
    if (!Constructor) { setError('Bu tarayıcı sesle yazmayı desteklemiyor. Chrome veya Edge üzerinden deneyebilirsiniz.'); return }
    const instance = new Constructor(); recognition.current = instance
    instance.lang = 'tr-TR'; instance.continuous = false; instance.interimResults = false
    instance.onresult = event => { const text = Array.from(event.results).map(r => r[0].transcript).join(' '); setMessage(previous => `${previous}${previous ? ' ' : ''}${text}`.slice(0, 1500)) }
    instance.onerror = event => setError(event.error === 'not-allowed' ? 'Mikrofon izni verilmedi. Tarayıcı izinlerini kontrol edin.' : event.error === 'no-speech' ? 'Ses algılanmadı. Tekrar deneyebilirsiniz.' : 'Sesle yazma başlatılamadı. Bu tarayıcıda hizmet kullanılamıyor olabilir.')
    instance.onend = () => setListening(false)
    try { instance.start(); setListening(true); setVoiceHelp(false); setError('') } catch { setError('Mikrofon başlatılamadı.'); setListening(false) }
  }
  const currentIndex = chats.findIndex(c => c.id === chat?.id)
  return <>
    <Button ref={launcher} className={styles.launcher} onClick={() => show ? close() : setShow(true)} aria-expanded={show} aria-controls="crm-assistant-chat" aria-label={show ? 'Asistanı küçült' : 'CRM asistanını aç'}><span aria-hidden="true" className={styles.symbol}>{show ? '−' : '✦'}</span><span>Asistan</span></Button>
    {show && <section id="crm-assistant-chat" role="dialog" aria-modal="false" aria-labelledby="crm-assistant-title" className={styles.window} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close() } }}>
      <div className={styles.header}><div><h2 id="crm-assistant-title" className="h5 mb-1">New World Asistan</h2><span className="small text-muted">Sohbetler hesabınıza kaydedilir</span></div><Button variant="light" size="sm" onClick={close} aria-label="Asistanı küçült">−</Button></div>
      <div className={styles.toolbar}>
        <Button variant="light" size="sm" disabled={loading || uploading || currentIndex < 0 || currentIndex >= chats.length - 1} onClick={() => void choose(chats[currentIndex + 1].id)} aria-label="Önceki sohbet">‹</Button>
        <Button variant="light" size="sm" className={styles.chatTitle} disabled={loading || uploading} aria-expanded={historyOpen} onClick={() => { setHistoryOpen(!historyOpen); void refreshList().catch(e => setError(e.message)) }}>{chat?.title || 'Sohbet geçmişi'} ▾</Button>
        <Button variant="light" size="sm" disabled={loading || uploading || currentIndex <= 0} onClick={() => void choose(chats[currentIndex - 1].id)} aria-label="Sonraki sohbet">›</Button>
        <Button variant="outline-primary" size="sm" disabled={loading || uploading} onClick={() => void newChat()} aria-label="Yeni sohbet">＋</Button>
      </div>
      {historyOpen && <div className={styles.history} aria-label="Eski sohbetler"><strong className="small">Sohbet geçmişi</strong>{chats.map(c => <button type="button" key={c.id} className={styles.historyItem} aria-current={c.id === chat?.id ? 'true' : undefined} onClick={() => void choose(c.id)}><span>{c.title}</span><small>{c.status === 'running' ? 'Yanıt bekleniyor' : new Date(c.updatedAt).toLocaleDateString('tr-TR')}</small></button>)}{next && <Button size="sm" variant="link" onClick={() => void refreshList(next).catch(e => setError(e.message))}>Daha eski sohbetler</Button>}</div>}
      <div ref={conversation} className={styles.conversation}>
        {loading && <div role="status"><Spinner size="sm" /> Sohbet yükleniyor…</div>}
        {!entries.length && !loading && <><p className="text-muted small mb-0">Müşterileri, ilanları ve tapu takibini sorun; müşteri kaydedin veya toplantı planlayın. Fotoğraf ekleyerek yeni ilan hazırlayabilirsiniz.</p><div className="d-flex flex-column gap-2">{examples.map(example => <Button key={example} variant="light" className="text-start" size="sm" disabled={disabled || !chat} onClick={() => void send(example)}>{example}</Button>)}</div></>}
        <div role="log" aria-live="polite" aria-label="Asistan konuşması" className="d-flex flex-column gap-3 flex-grow-1">
          {entries.map((entry, i) => <div key={entry.id || i} className={`${styles.bubble} p-3 rounded border ${entry.role === 'user' ? 'bg-primary-subtle' : 'bg-body-tertiary'}`}>
            <strong className="small">{entry.role === 'user' ? 'Siz' : 'Asistan'}</strong><p className="mb-1 mt-1" style={{ whiteSpace: 'pre-wrap' }}>{entry.content}</p>
            {!!entry.photos?.length && <div className={styles.photos}>{entry.photos.map(p => <a href={photoUrl(p.id)} target="_blank" rel="noreferrer" key={p.id} title={p.name}><Image unoptimized src={photoUrl(p.id)} alt={p.name} width={64} height={64} /></a>)}</div>}
            {!!entry.links?.length && <ul className="mb-0 ps-3">{entry.links.map(link => <li key={link.href}><Link href={link.href} onClick={close}>{link.label}</Link></li>)}</ul>}
            {entry.searchLink && <Link href={entry.searchLink} onClick={close}>Müşteri listesinde aç</Link>}
            {entry.draft && <div className="mt-2 border-top pt-2"><div className="fw-semibold">{entry.draft.title}</div><div style={{ whiteSpace: 'pre-wrap' }}>{entry.draft.when}</div>{entry.draft.customerName && <div>Müşteri: {entry.draft.customerName}</div>}{entry.draft.participantName && <div>Katılımcı: {entry.draft.participantName}</div>}<div className="small text-muted">{entry.draft.hint || 'Kendi takviminize eklenir.'}</div><Button className="mt-2" size="sm" disabled={disabled || entry.saved || entry.cancelled} onClick={() => void send('', entry.draft!.token)}>{entry.saved ? 'Kaydedildi' : entry.cancelled ? 'Taslak kapatıldı' : (entry.draft.saveLabel || 'Takvime kaydet')}</Button>{!entry.saved && !entry.cancelled && <Button variant="link" size="sm" disabled={disabled} onClick={() => void cancelDraft(entry.draft!.token)}>Vazgeç</Button>}</div>}
          </div>)}
        </div>
        {busy && <div role="status" className="small text-muted"><Spinner size="sm" className="me-2" />İsteğiniz işleniyor… <span aria-hidden="true">{elapsed} sn geçti</span><div className="mt-1">{elapsed >= 30 ? 'Yoğunluğa göre sürebilir. Bu süre tahmin değil, geçen süredir.' : 'Kutuyu küçültebilirsiniz; yanıt sohbetinize kaydedilir.'}</div></div>}
        {sending && !busy && <div role="status" className="small text-muted">Diğer sohbetteki yanıt bekleniyor…</div>}
        {error && <Alert variant="warning" role="alert" className="mb-0">{error}</Alert>}
      </div>
      <Form className={styles.composer} onSubmit={e => { e.preventDefault(); void send(message) }} onDragOver={e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault() }} onDrop={e => { e.preventDefault(); void upload(Array.from(e.dataTransfer.files)) }} onPaste={e => { const files = Array.from(e.clipboardData.files).filter(f => f.type.startsWith('image/')); if (files.length) { e.preventDefault(); void upload(files) } }}>
        {!!photos.length && <><div className={styles.photos}>{photos.map(p => <div key={p.id} className={styles.photo}><Image unoptimized src={photoUrl(p.id)} alt={p.originalName} width={56} height={56} /><button type="button" disabled={disabled} onClick={() => void removePhoto(p.id)} aria-label={`${p.originalName} fotoğrafını ilandan çıkar`}>×</button></div>)}</div><p className="small text-muted mb-2">{photos.length} fotoğraf yeni ilana eklenecek. Konum ve fiyatı yazın; fotoğraf içeriği yorumlanmaz.</p></>}
        {voiceHelp && <div className="small border rounded p-2 mb-2">Sesle yazma tarayıcınızın hizmetini kullanır; ses tarayıcı sağlayıcısına gönderilebilir. Metni kontrol edip kendiniz gönderirsiniz.<div className="mt-1"><Button size="sm" onClick={startVoice} disabled={disabled}>Mikrofonu başlat</Button><Button size="sm" variant="link" onClick={() => setVoiceHelp(false)}>Vazgeç</Button></div></div>}
        <Form.Label htmlFor="crm-assistant-message" className="visually-hidden">Asistana yazın</Form.Label>
        <Form.Control id="crm-assistant-message" ref={input} as="textarea" rows={2} maxLength={1500} value={message} disabled={busy || loading || uploading} onChange={e => setMessage(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(message) } }} placeholder={listening ? 'Dinleniyor…' : 'Bir şey sorun veya yapılacak işi yazın…'} />
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple hidden onChange={e => void upload(e.target.files)} />
        <div className="d-flex align-items-center gap-2 mt-2"><Button size="sm" variant="light" disabled={disabled || !chat} onClick={() => fileInput.current?.click()}>{uploading ? 'Yükleniyor…' : '＋ Fotoğraf'}</Button><Button size="sm" variant={listening ? 'danger' : 'light'} disabled={busy || loading || uploading} onClick={() => listening ? recognition.current?.stop() : setVoiceHelp(!voiceHelp)} title={listening ? 'Dinlemeyi durdur' : 'Sesle yaz'} aria-label={listening ? 'Dinlemeyi durdur' : 'Sesle yaz'}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{listening ? <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /> : <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" /></>}</svg></Button><Button type="submit" size="sm" className="ms-auto" disabled={disabled || !chat || !message.trim()}>Gönder</Button></div>
      </Form>
    </section>}
  </>
}
