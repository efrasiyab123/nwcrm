import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { googleReady, googleToken, hepsiemlakReady, hepsiemlakListings } from '@/lib/crm-integrations'
import type { StoredTask } from '@/lib/task-store'
import { createTask, updateTask, listTasks } from '@/lib/task-store'
import { Prisma } from '@prisma/client'
export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const row = await prisma.crmAccessPolicy.findUnique({ where: { id: `google:${actor.id}` } })
  return NextResponse.json({
    google: { configured: googleReady(), connected: !!row, updatedAt: row?.updatedAt },
    hepsiemlak: { configured: hepsiemlakReady(), canImport: isAdmin(actor.role) },
  })
}
export async function POST(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  try {
    const b = await req.json()
    if (b.action === 'GOOGLE_DISCONNECT') {
      await prisma.crmAccessPolicy.deleteMany({ where: { id: `google:${actor.id}` } })
      return NextResponse.json({ success: true })
    }
    if (b.action === 'GOOGLE_IMPORT') {
      const token = await googleToken(actor.id),
        tasks = await listTasks(),
        byKey = new Map<string | undefined, StoredTask>(tasks.map((t) => [t.automationKey, t]))
      let created = 0,
        updated = 0,
        pageToken = ''
      const from = new Date(Date.now() - 7 * 86400000).toISOString(),
        to = new Date(Date.now() + 90 * 86400000).toISOString()
      for (let page = 0; page < 20; page++) {
        const q = new URLSearchParams({
          timeMin: from,
          timeMax: to,
          singleEvents: 'true',
          showDeleted: 'true',
          maxResults: '250',
          ...(pageToken ? { pageToken } : {}),
        })
        const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${q}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(15000),
        })
        if (!r.ok) throw new Error(`Google Takvim okunamadı (${r.status})`)
        const data = await r.json()
        for (const event of data.items || []) {
          if (typeof event.id !== 'string') continue
          const key = `google:${actor.id}:${event.id}`,
            old = byKey.get(key)
          if (event.status === 'cancelled') {
            if (old) {
              await updateTask(old.id, { status: 'ARCHIVED' })
              updated++
            }
            continue
          }
          const dueDate = event.start?.dateTime || event.start?.date
          if (!dueDate || !Number.isFinite(Date.parse(dueDate))) continue
          const input = {
            title: String(event.summary || 'Google Takvim etkinliği').slice(0, 300),
            description: String(event.description || '').slice(0, 10000),
            location: String(event.location || '').slice(0, 1000),
            dueDate,
          }
          if (old) {
            if (
              input.title !== old.title ||
              input.dueDate !== old.dueDate ||
              input.description !== old.description ||
              input.location !== old.location
            ) {
              await updateTask(old.id, input)
              updated++
            }
          } else {
            try {
              const task = await createTask({
                ...input,
                taskType: 'Google Takvim',
                automationKey: key,
                assigneeUserIds: [actor.id],
                createdByUserId: actor.id,
              })
              byKey.set(key, task)
              created++
            } catch (e) {
              if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e
            }
          }
        }
        pageToken = data.nextPageToken || ''
        if (!pageToken) break
      }
      return NextResponse.json({
        message: `${created} etkinlik eklendi, ${updated} etkinlik güncellendi.${pageToken ? ' Daha fazla etkinlik için tarih aralığı daraltılmalı.' : ''}`,
      })
    }
    if (!isAdmin(actor.role)) return NextResponse.json({ error: 'İlan aktarımı için yönetici yetkisi gerekli' }, { status: 403 })
    if (b.action === 'HEPSI_PREVIEW') {
      const page = Number(b.page || 1)
      if (!Number.isInteger(page) || page < 1 || page > 10000) throw new Error('Geçersiz sayfa')
      const data = await hepsiemlakListings(page, b.status === 'PASSIVE' ? 'PASSIVE' : 'ACTIVE')
      await prisma.crmAccessPolicy.upsert({
        where: { id: `hepsi-preview:${actor.id}` },
        create: { id: `hepsi-preview:${actor.id}`, data: data as unknown as Prisma.InputJsonValue },
        update: { data: data as unknown as Prisma.InputJsonValue },
      })
      return NextResponse.json(data)
    }
    if (b.action === 'HEPSI_IMPORT') {
      const preview = await prisma.crmAccessPolicy.findUnique({ where: { id: `hepsi-preview:${actor.id}` } })
      if (!preview || Date.now() - preview.updatedAt.getTime() > 900000) throw new Error('İlan önizlemesini yenileyin')
      const ids = Array.isArray(b.ids) ? [...new Set(b.ids.map(String))] : []
      if (!ids.length || ids.length > 50) throw new Error('1–50 ilan seçin')
      const source = (preview.data as { content: Record<string, unknown>[] }).content.filter((p) => ids.includes(String(p.realtyId)))
      if (source.length !== ids.length) throw new Error('İlan seçimi önizlemeyle eşleşmiyor')
      const advisorId = typeof b.advisorId === 'string' ? b.advisorId : actor.id
      if (!(await prisma.user.count({ where: { id: advisorId, isActive: true } }))) throw new Error('Aktif danışman seçin')
      const result = await prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(823747)`
          let created = 0,
            skipped = 0
          for (const p of source) {
            const key = `hepsi-listing:${p.realtyId}`
            if (await tx.crmAccessPolicy.findUnique({ where: { id: key } })) {
              skipped++
              continue
            }
            const price = Number(p.price)
            if (!Number.isFinite(price) || price < 0) throw new Error('Geçersiz ilan fiyatı')
            const photo = typeof p.photoUrl === 'string' && /^https:\/\/[^/]+\.hemlak\.com\//.test(p.photoUrl) ? p.photoUrl : null
            const property = await tx.property.create({
              data: {
                officeId: actor.officeId,
                title: String(p.title || p.listingId).slice(0, 300),
                description: String(p.description || ''),
                type: String(p.category || '')
                  .toLocaleLowerCase('tr-TR')
                  .includes('kira')
                  ? 'Kiralik'
                  : 'Satilik',
                propertyType: String(p.subCategory || p.mainCategory || 'Diğer'),
                status: 'Passive',
                publishOnWebsite: false,
                city: String(p.cityName || ''),
                district: String(p.countyName || ''),
                neighborhood: String(p.districtName || ''),
                price,
                currency: p.currency === 'TL' ? 'TRY' : String(p.currency || 'TRY'),
                rooms: String(p.room || ''),
                latitude: typeof p.latitude === 'number' ? p.latitude : null,
                longitude: typeof p.longitude === 'number' ? p.longitude : null,
                mainimage: photo,
                uploadedById: actor.id,
                portfolioAdvisorId: advisorId,
                extra: {
                  source: 'HEPSIEMLAK',
                  externalId: String(p.realtyId),
                  listingId: String(p.listingId || ''),
                  sourceUrl: String(p.realtyDetailUrl || ''),
                  externalFirmUserId: String(p.firmUserId || ''),
                },
              },
            })
            await tx.crmAccessPolicy.create({ data: { id: key, data: { propertyId: property.id } } })
            await tx.personnelActionLog.create({
              data: {
                userId: actor.id,
                action: 'HEPSIEMLAK_IMPORTED',
                entityType: 'PROPERTY',
                entityId: property.id,
                payload: { externalId: String(p.realtyId) },
              },
            })
            created++
          }
          return { created, skipped }
        },
        { timeout: 30000 },
      )
      return NextResponse.json({ message: `${result.created} ilan taslak olarak aktarıldı, ${result.skipped} önceden aktarılmış ilan atlandı.` })
    }
    throw new Error('Geçersiz işlem')
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Bağlantı işlemi tamamlanamadı' }, { status: 400 })
  }
}
