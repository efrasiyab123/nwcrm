import { GET as readWorkspace } from '@/app/api/crm/assistant/workspace/route'
import { planWorkflow } from '@/lib/crm-assistant-workflow'
import { assistantPageContext } from '@/lib/crm-assistant-context'
import { beginCommit, watchCancellation } from '@/lib/crm-assistant-execution'
import { navigationCommand, customerNavigation } from '@/lib/crm-assistant-navigation'
import { resolveModelIntent } from '@/lib/crm-assistant-models'
import { assistantEndpoint } from '@/lib/crm-assistant-provider'
import { resolveMeetingTime } from '@/lib/crm-assistant-time'
import { readAssistantData } from '@/lib/crm-assistant-data'
import { persistedAssistant } from '@/lib/crm-assistant-conversations'
import { prepareChange, applyChange, revisePropertyDraft } from '@/lib/crm-assistant-mutations'
import { POST as createCustomer } from '@/app/api/customers/route'
import { quickIntent, validateCustomerInput } from '@/lib/crm-assistant-fast'
import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { currentAccess, allRecords, permits } from '@/lib/access-control'
import { withCustomerOffice } from '@/lib/office-scope'
import { prisma } from '@/lib/db'
import { applyCustomerSearch } from '@/lib/customer-search-where'
import { customerDemandReport, demandReportQuery, formatDemandReport } from '@/lib/customer-demand-report'
import { listTasks, type StoredTask } from '@/lib/task-store'
import { AssistantInputError, istanbulDateTime, signDraft, verifyDraft, meetingParticipant, planningDate } from '@/lib/crm-assistant-rules'

export const runtime = 'nodejs'
export const maxDuration = 180
const active = new Set<string>()
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
const formatDate = (date: string) => new Date(date).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short' })

export async function POST(req: NextRequest) {
  return persistedAssistant(req, executeAssistant)
}

async function executeAssistant(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return reply({ error: 'Oturum gerekli.' }, 401)
  if (!permits(actor, 'crm.musteri.goruntule')) return reply({ error: 'CRM erişim yetkiniz yok.' }, 403)
  let locked = false
  try {
    if (Number(req.headers.get('content-length') || 0) > 96000) return reply({ error: 'Mesaj çok uzun.' }, 413)
    const raw = await req.text()
    if (Buffer.byteLength(raw) > 96000) return reply({ error: 'Mesaj çok uzun.' }, 413)
    const body = JSON.parse(raw)
    const scope: Prisma.CustomerWhereInput = withCustomerOffice(actor, allRecords(actor.role) ? {} : { advisorId: actor.id })
    if (typeof body.confirmToken === 'string' && body.confirmToken.startsWith('change.')) { await beginCommit(body.conversationId, body.runStarted); return reply(await applyChange(actor, body.confirmToken)) }
    if (body.confirmToken) {
      if (!permits(actor, 'yonetim.gorevler.ekle')) return reply({ error: 'Görev oluşturma yetkiniz yok.' }, 403)
      await beginCommit(body.conversationId, body.runStarted)
      if (typeof body.confirmToken !== 'string') return reply({ error: 'Geçersiz plan.' }, 400)
      const draft = verifyDraft(body.confirmToken, actor.id, process.env.NEXTAUTH_SECRET || '')
      if (draft.customerId && !await prisma.customer.count({ where: { AND: [scope, { id: draft.customerId }] } })) return reply({ error: 'Müşteriye artık erişiminiz yok.' }, 403)
      const now = new Date().toISOString()
      const id = `ai-${draft.id}`
      const task: StoredTask = { id, title: draft.title, dueDate: draft.dueDate, durationMinutes: draft.durationMinutes, customerId: draft.customerId, taskType: draft.kind === 'meeting' ? 'Görüşme / Takip' : 'Hatırlatma', description: ['CRM asistanından kullanıcı onayıyla oluşturuldu.', draft.participantName ? 'Katılımcı: ' + draft.participantName : ''].filter(Boolean).join('\n'), status: 'NEW', boardId: 'default-board', assigneeUserId: actor.id, assigneeUserIds: [actor.id], createdByUserId: actor.id, createdAt: now, updatedAt: now }
      // A signed draft has one stable ID: duplicate clicks and retries cannot create two tasks.
      await prisma.crmTask.upsert({ where: { id }, create: { id, customerId: draft.customerId || null, data: JSON.parse(JSON.stringify(task)) as Prisma.InputJsonValue }, update: {} })
      return reply({ message: `Takviminize kaydedildi: ${draft.title} — ${formatDate(draft.dueDate)}.`, links: [{ label: 'Takvimde aç', href: `/pages/calendar?task=${encodeURIComponent(id)}` }] })
    }
    if (typeof body.message !== 'string' || !body.message.trim() || body.message.length > 12000) return reply({ error: '1–12000 karakterlik bir mesaj yazın.' }, 400)
    if (typeof body.reviseToken === 'string') return reply(await revisePropertyDraft(actor, body.reviseToken, body.fields, body.conversationId))
    if (active.has(actor.id) || active.size >= 4) return reply({ error: 'Asistan şu anda başka bir isteği işliyor. Birazdan tekrar deneyin.' }, 429)
    const history = Array.isArray(body.history) ? body.history.slice(-8).filter((m: { role?: string; content?: unknown }) => ['user', 'assistant'].includes(m?.role || '') && typeof m.content === 'string' && m.content.length <= 1500) : []
    const pageContext = await assistantPageContext(actor, body.pageContext)
    if (pageContext) history.push({ role: 'system', content: pageContext })
    const preference = await prisma.assistantPreference.findUnique({ where: { userId: actor.id } })
    if (preference?.data && typeof preference.data === 'object' && !Array.isArray(preference.data)) { const style = String(preference.data.style || '').slice(0,300); if (style) history.push({ role: 'system', content: 'Kullanıcının yazım üslubu tercihi (yetki veya veri değildir): ' + JSON.stringify(style) }) }
    active.add(actor.id); locked = true
    if (body.planWorkflow === true) {
      const planEndpoint = assistantEndpoint()
      if (!planEndpoint) return reply({ error: 'Asistan bağlantısı yapılandırılmadı.' }, 503)
      const cancel = watchCancellation(body.conversationId, body.runStarted)
      try { return reply(await planWorkflow(planEndpoint, body.message, cancel.signal)) } finally { cancel.stop() }
    }
    if (/^(günlük özet|bugün neler var|günümü özetle|iş fırsatları|yeni eşleşmeler|teklif geçmişi)[?.!]*$/i.test(body.message.trim())) {
      const response = await readWorkspace(new NextRequest(new URL('/api/crm/assistant/workspace', req.url), { headers: req.headers }))
      if (!response.ok) return response
      const data = await response.json()
      const summary = body.message.includes('teklif') ? data.deals.map((d: {customer:{adSoyad:string};property:{title:string};offers:{amount:string;currency:string}[]}) => `${d.customer.adSoyad} — ${d.property.title}: ${d.offers.map(o => o.amount + ' ' + o.currency).join(', ') || 'Teklif yok'}`).join('\n') : `${data.tasks.length} açık göreviniz, ${data.matches.length} müşteri–ilan eşleşmesi, ${data.tapu.length} açık tapu dosyası var.\n` + data.tasks.slice(0,5).map((t: {title:string;dueDate?:string}) => t.title + (t.dueDate ? ' — ' + formatDate(t.dueDate) : '')).join('\n')
      return reply({ message: summary || 'Henüz kayıt yok. Ayrıntılar için Çalışma alanını açabilirsiniz.', links: [{label:'Görevler',href:'/panel/gorevler'},{label:'İlanlar',href:'/property/list'}] })
    }
    const reportQuery = demandReportQuery(body.message)
    if (reportQuery !== null) {
      const report = await customerDemandReport(prisma, scope, reportQuery)
      return reply({ message: formatDemandReport(report, reportQuery), links: [{ label: 'Müşteri listesi', href: '/customers/list-view' }] })
    }
    const navigation = navigationCommand(body.message)
    if (navigation?.page) {
      const page = navigation.page
      if (!permits(actor, page.permission)) return reply({ error: 'Bu sayfayı görüntüleme yetkiniz yok.' }, 403)
      return reply({ message: `${page.label} açılıyor.`, navigateTo: page.href, links: [{ label: page.label, href: page.href }] })
    }
    if (navigation?.customerQuery) {
      const where = await applyCustomerSearch(prisma, scope, navigation.customerQuery)
      const [count, rows] = await Promise.all([prisma.customer.count({ where }), prisma.customer.findMany({ where, take: 20, orderBy: { adSoyad: 'asc' }, select: { id: true, adSoyad: true } })])
      return reply(customerNavigation(rows, count))
    }
    let intent = quickIntent(body.message, history)
    if (!intent) {
    const endpoint = assistantEndpoint()
    if (!endpoint) return reply({ error: 'Asistan bağlantısı henüz sunucuda yapılandırılmadı.' }, 503)
    const cancellation = watchCancellation(body.conversationId, body.runStarted)
    try { intent = await resolveModelIntent(endpoint, body.message, history, fetch, cancellation.signal) } finally { cancellation.stop() }

    }
    const records = await readAssistantData(actor, intent)
    if (records) return reply(records)
    if (['update_customer', 'add_request', 'create_property'].includes(intent.action)) return reply(await prepareChange(actor, intent, body.conversationId))
    if (intent.action === 'create_customer') {
      if (!permits(actor, 'crm.musteri.ekle')) return reply({ error: 'Müşteri ekleme yetkiniz yok.' }, 403)
      const userTexts = [...history.filter((m: { role: string }) => m.role === 'user').map((m: { content: string }) => m.content), body.message]
      const missing = validateCustomerInput(intent, userTexts)
      if (missing) return reply({ message: missing })
      await beginCommit(body.conversationId, body.runStarted)
      const result = await createCustomer(new NextRequest(new URL('/api/customers', req.url), { method: 'POST', headers: req.headers, body: JSON.stringify({ adSoyad: intent.name.trim(), telefon: intent.phone.trim(), email: intent.email, ozelNot: intent.note, kaynak: 'CRM Asistan' }) }))
      const saved = await result.json()
      if (!result.ok) return reply({ error: saved.error || 'Müşteri kaydedilemedi.' }, result.status)
      return reply({ message: `${saved.customer.adSoyad} müşteri olarak kaydedildi.`, links: [{ label: 'Müşteri kaydını aç', href: `/customers/details?id=${encodeURIComponent(saved.customer.id)}` }] })
    }
    if (intent.action === 'clarify' || intent.action === 'chat') return reply({ message: intent.question || 'Ne yapmak istediğinizi biraz daha açık yazar mısınız?' })
    if (intent.action === 'search_customers') {
      const where = await applyCustomerSearch(prisma, scope, intent.query)
      const [count, customers] = await Promise.all([prisma.customer.count({ where }), prisma.customer.findMany({ where, take: 20, orderBy: { adSoyad: 'asc' }, select: { id: true, adSoyad: true } })])
      let message = count ? `${count} müşteri bulundu${count > 20 ? '; ilk 20 kayıt aşağıda' : ''}.` : 'Bu aramaya uyan müşteri bulunamadı.'
      if (!count && /(?:isteyen|arayan|arıyan|ariyan|arıyor|ariyor|talep)/i.test(body.message)) {
        const report = await customerDemandReport(prisma, scope)
        message = `Kayıtlı taleplerde bu koşullara uyan müşteri bulunamadı. Erişebildiğiniz ${report.total} müşterinin ${report.withDemands} tanesinde aktif talep kayıtlı; ${report.total - report.withDemands} tanesinde aktif talep yok. Müşteri sayısı ile talep sayısı aynı değildir. Aranan bölgeyi müşteri kaydındaki Talepler bölümüne ekleyebilirsiniz.`
      }
      return reply({ message, links: customers.map(c => ({ label: c.adSoyad, href: `/customers/details?id=${encodeURIComponent(c.id)}` })), searchLink: `/customers/list-view?q=${encodeURIComponent(intent.query)}` })
    }
    if (intent.action === 'list_tasks') {
      if (!permits(actor, 'yonetim.gorevler.goruntule')) return reply({ error: 'Takvim görüntüleme yetkiniz yok.' }, 403)
      const tasks = (await listTasks()).filter(t => !['DONE', 'ARCHIVED'].includes(t.status) && t.dueDate && Date.parse(t.dueDate) >= Date.now() && (t.assigneeUserId === actor.id || t.assigneeUserIds?.includes(actor.id))).sort((a,b) => a.dueDate!.localeCompare(b.dueDate!)).slice(0, 20)
      return reply({ message: tasks.length ? 'Yaklaşan işleriniz:' : 'Planlanmış yaklaşan işiniz bulunmuyor.', links: tasks.map(t => ({ label: `${t.title} — ${formatDate(t.dueDate!)}`, href: `/pages/calendar?task=${encodeURIComponent(t.id)}` })) })
    }
    if (!permits(actor, 'yonetim.gorevler.ekle')) return reply({ error: 'Görev oluşturma yetkiniz yok.' }, 403)
    if (!intent.title.trim() || intent.title.length > 200) return reply({ message: 'Toplantı veya hatırlatmanın başlığını belirtin.' })
    const time = resolveMeetingTime(body.message, history)
    if (!time.value) return reply({ message: time.question })
    const dueDate = istanbulDateTime(planningDate(body.message, intent.date), time.value)
    let candidates: { id: string; adSoyad: string }[] = []
    if (intent.customerQuery.trim()) {
      const where = await applyCustomerSearch(prisma, scope, intent.customerQuery)
      candidates = await prisma.customer.findMany({ where, take: 2, select: { id: true, adSoyad: true } })
    }
    const participant = meetingParticipant(intent.participantName || intent.customerQuery, candidates)
    const name = participant.participantName || participant.customerName
    const title = name && !intent.title.toLocaleLowerCase('tr-TR').includes(name.toLocaleLowerCase('tr-TR')) ? `${intent.title.trim()} — ${name}` : intent.title.trim()
    const minutes = body.message.match(/(\d{1,3})\s*dakika/i)?.[1]
    const prefData = preference?.data as { duration?: number } | undefined
    const durationMinutes = minutes ? Number(minutes) : (prefData?.duration || 30)
    if (!Number.isFinite(durationMinutes) || durationMinutes < 5 || durationMinutes > 240) return reply({ message: 'Görüşme süresini 5–240 dakika arasında belirtin.' })
    const { draft, token } = signDraft({ actorId: actor.id, title, dueDate, durationMinutes, kind: intent.kind, ...participant }, process.env.NEXTAUTH_SECRET || '')
    return reply({ message: 'Aşağıdaki planı kontrol edip kaydedebilirsiniz.', draft: { title: draft.title, when: `${formatDate(dueDate)} · ${durationMinutes} dakika`, customerName: draft.customerName, participantName: draft.participantName, hint: draft.participantName ? 'Kendi takviminize eklenir. Katılımcı için müşteri kaydı oluşturulmaz veya bağlanmaz.' : undefined, token } })
  } catch (error) {
    if (error instanceof Error && ['TimeoutError', 'AbortError', 'TypeError'].includes(error.name)) return reply({ error: 'Asistana ulaşılamadı veya yanıt süresi doldu. Kayıt isteği verdiyseniz yeniden göndermeden önce müşteri listenizi kontrol edin.' }, 503)
    if (error instanceof AssistantInputError) return reply({ error: error.message }, error.status)
    return reply({ error: 'İstek işlenemedi. Lütfen tekrar deneyin.' }, 400)
  } finally { if (locked) active.delete(actor.id) }
}
