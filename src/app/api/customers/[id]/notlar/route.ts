import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { lockCustomer, newId } from '@/lib/customer-quick-actions'
import type { TimelineEntry } from '@/app/(admin)/customers/add/types/talep'

// Appends a call/visit note to the customer history. Customer scope is enforced by src/proxy.ts.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const { id } = await params
    const body = (await req.json().catch(() => null)) as { text?: unknown; date?: unknown; time?: unknown } | null
    const text = typeof body?.text === 'string' ? body.text.trim() : ''
    if (!text) return NextResponse.json({ error: 'Not yazın.' }, { status: 400 })
    if (text.length > 4000) return NextResponse.json({ error: 'Not en fazla 4000 karakter olabilir.' }, { status: 400 })
    const date = typeof body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : undefined
    const time = typeof body?.time === 'string' && /^\d{2}:\d{2}$/.test(body.time) ? body.time : new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
    const author = [member.firstName, member.lastName].filter(Boolean).join(' ') || member.email
    const entry: TimelineEntry = { id: newId('not'), time, text: `${text} — ${author}`, ...(date ? { date } : {}), createdAt: Date.now() }

    const saved = await prisma.$transaction(async (tx) => {
      const customer = await lockCustomer(tx, id)
      if (!customer) return null
      const timeline = Array.isArray(customer.timeline) ? (customer.timeline as TimelineEntry[]) : []
      await tx.customer.update({ where: { id }, data: { timeline: [...timeline, entry] } })
      await tx.personnelActionLog.create({
        data: { userId: member.id, action: 'CUSTOMER_NOTE_ADDED', entityType: 'CUSTOMER', entityId: id, entityLabel: customer.adSoyad, payload: { noteId: entry.id } },
      })
      return entry
    })
    if (!saved) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
    return NextResponse.json({ entry: saved }, { status: 201 })
  } catch (e) {
    console.error('Customer note POST', e)
    return NextResponse.json({ error: 'Not kaydedilemedi. Lütfen tekrar deneyin.' }, { status: 500 })
  }
}
