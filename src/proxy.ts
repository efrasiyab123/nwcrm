import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, apiPermission, pagePermission, permits, allRecords, isAdmin, canChangeProperty } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { customerOfficeWhere, ownsOfficeRecord } from '@/lib/office-scope'
export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname
  if (path.startsWith('/api/auth/') || path.startsWith('/api/public/') || path.startsWith('/api/field-inspections/public/') ||
      (path.startsWith('/api/media/') && req.method === 'GET') || path === '/api/whatsapp/webhook' || path === '/api/reminders/dispatch' || path === '/api/analytics/visit') return NextResponse.next()
  try {
    const member = await currentAccess(req)
    if (!member) {
      if (path.startsWith('/api/')) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
      const login = new URL('/auth/sign-in', req.url)
      login.searchParams.set('redirectTo', path + req.nextUrl.search)
      const response = NextResponse.redirect(login)
      response.headers.set('Cache-Control', 'private, no-store')
      return response
    }
    if (path.startsWith('/api/') && !permits(member, apiPermission(path, req.method))) return NextResponse.json({ error: 'Bu işlem için yetkiniz bulunmuyor' }, { status: 403 })
    if (!path.startsWith('/api/')) {
      const permission = pagePermission(path)
      if (permission && !permits(member, permission))
        return new NextResponse('Bu ekran için yetkiniz bulunmuyor.', { status: 403 })
    }
    const reading = ['GET', 'HEAD', 'OPTIONS'].includes(req.method)
    // Franchise offices: a customer is reachable only by its office (or an office it was shared with).
    const officeCustomers = customerOfficeWhere(member)
    if (Object.keys(officeCustomers).length) {
      const visible = (where: object) => prisma.customer.count({ where: { AND: [where, officeCustomers] } })
      const scopedCustomerId = path.match(/^\/api\/customers\/([^/]+)/)?.[1] || (path.startsWith('/customers/details') ? req.nextUrl.searchParams.get('id') : req.nextUrl.searchParams.get('customerId'))
      if (scopedCustomerId && !['export', 'import-vcf'].includes(scopedCustomerId) && !(await visible({ id: scopedCustomerId })))
        return path.startsWith('/api/') ? NextResponse.json({ error: 'Bu müşteri başka bir ofise ait' }, { status: 403 }) : new NextResponse('Bu müşteri başka bir ofise ait.', { status: 403 })
      const linked: Array<[RegExp, (id: string) => Promise<number>]> = [
        [/^\/api\/crm\/property-offers\/([^/]+)/, (id) => prisma.customerPropertyOffer.count({ where: { id, customer: officeCustomers } })],
        [/^\/api\/crm\/meetings\/([^/]+)/, (id) => prisma.crmMeeting.count({ where: { id, customer: officeCustomers } })],
        [/^\/api\/crm\/smart-match\/([^/]+)/, (id) => prisma.smartMatch.count({ where: { id, customer: officeCustomers } })],
        [/^\/api\/crm\/customer-preferences\/([^/]+)/, (id) => visible({ id })],
        [/^\/api\/crm\/portal-memberships\/([^/]+)/, (id) => visible({ id })],
        [/^\/api\/crm\/customer-property-access\/([^/]+)/, (id) => prisma.customerPropertyAccess.count({ where: { id, customer: officeCustomers } })],
        [/^\/api\/after-sales\/([^/]+)/, (id) => prisma.afterSalesSupport.count({ where: { id, customer: officeCustomers } })],
      ]
      for (const [pattern, count] of linked) {
        const id = path.match(pattern)?.[1]
        if (id && !['photos', 'run'].includes(id) && !(await count(id))) return NextResponse.json({ error: 'Bu kayıt başka bir ofise ait' }, { status: 403 })
      }
      if (!reading && req.headers.get('content-type')?.includes('application/json')) {
        const body = await req.clone().json().catch(() => null)
        if (body?.customerId && !(await visible({ id: String(body.customerId) }))) return NextResponse.json({ error: 'Bu müşteri başka bir ofise ait' }, { status: 403 })
      }
    }
    const changedPropertyId = (!reading ? path.match(/^\/api\/properties\/([^/]+)/)?.[1] : null) || path.match(/^\/property\/edit\/([^/]+)/)?.[1]
    if (changedPropertyId) {
      const property = await prisma.property.findUnique({ where: { id: changedPropertyId }, select: { uploadedById: true, officeId: true } })
      if (!property) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
      if (!ownsOfficeRecord(member, property.officeId)) return NextResponse.json({ error: 'İlanı yalnızca sahibi olan ofis değiştirebilir' }, { status: 403 })
      if (!canChangeProperty(member, property, req.method === 'DELETE' ? 'sil' : 'duzenle'))
        return NextResponse.json({ error: 'İlanı yalnızca yükleyen kişi veya yönetici değiştirebilir' }, { status: 403 })
    }
    if (!allRecords(member.role) && /^\/api\/finans\/contracts(?:\/|$)/.test(path) && !/^\/api\/finans\/contracts\/(sale-agreements|prefill)(?:\/|$)/.test(path)) return NextResponse.json({ error: 'Ofis mali sözleşmeleri için yönetici yetkisi gerekli' }, { status: 403 })
    if (!isAdmin(member.role)) {
      if (path.startsWith('/api/finans/hakedis/') && !['GET','HEAD','OPTIONS'].includes(req.method)) return NextResponse.json({ error: 'Kazanç onayı ve ödeme için broker yetkisi gerekli' }, { status: 403 })
      if (path.startsWith('/api/ekspertiz/private-valuations/')) {
        const segment = path.split('/')[4]
        if (['summary','summary-pdf','bulk-download'].includes(segment)) return NextResponse.json({ error: 'Toplu ekspertiz raporları broker yetkisi gerektirir' }, { status: 403 })
        if (segment === 'documents') {
          if (!await prisma.privateValuationDocument.count({ where: { id: path.split('/')[5], request: { assignedUserId: member.id } } })) return NextResponse.json({ error: 'Belge erişimi yok' }, { status: 403 })
        } else if (segment && !await prisma.privateValuationRequest.count({ where: { id: segment, assignedUserId: member.id } })) return NextResponse.json({ error: 'Ekspertiz erişimi yok' }, { status: 403 })
      }
      if (path.startsWith('/api/ekspertiz/private-valuations') && !['GET','HEAD','OPTIONS'].includes(req.method) && req.headers.get('content-type')?.includes('application/json')) {
        const body = await req.clone().json().catch(() => null)
        if (body && Object.hasOwn(body, 'assignedUserId') && body.assignedUserId !== member.id) return NextResponse.json({ error: 'Personel atamasını broker değiştirebilir' }, { status: 403 })
      }
    }
    if (!allRecords(member.role) && /^\/api\/field-inspections\/[^/]+/.test(path)) {
      const id = path.split('/')[3]
      if (!await prisma.fieldInspection.count({ where: { id, OR: [{ assignedTo: member.id }, { requestedBy: member.id }] } })) return NextResponse.json({ error: 'Saha kaydına erişim yok' }, { status: 403 })
      if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.headers.get('content-type')?.includes('application/json')) {
        const b = await req.clone().json().catch(()=>null)
        if (b?.assignedTo && b.assignedTo !== member.id) return NextResponse.json({ error: 'Atama için yönetici yetkisi gerekli' }, { status: 403 })
      }
    }
    if (!allRecords(member.role)) {
      // An assigned worker may retain the related records on their own request,
      // but cannot attach another advisor's unrelated customer or property.
      const valuationId = path.match(/^\/api\/ekspertiz\/private-valuations\/([^/]+)$/)?.[1]
      const assignedValuation = valuationId ? await prisma.privateValuationRequest.findFirst({ where: { id: valuationId, assignedUserId: member.id }, select: { customerId: true, propertyId: true } }) : null
      const inspectionId = path.match(/^\/api\/field-inspections\/([^/]+)$/)?.[1]
      const assignedInspection = inspectionId ? await prisma.fieldInspection.findFirst({ where: { id: inspectionId, OR: [{ assignedTo: member.id }, { requestedBy: member.id }] }, select: { propertyId: true } }) : null
      const customerId = path.match(/^\/api\/customers\/([^/]+)/)?.[1] || (path.startsWith('/customers/details') ? req.nextUrl.searchParams.get('id') : req.nextUrl.searchParams.get('customerId'))
      const propertyId = path.match(/^\/api\/properties\/([^/]+)/)?.[1] || path.match(/^\/property\/(?:details|edit)\/([^/]+)/)?.[1] || req.nextUrl.searchParams.get('propertyId')
      if (!reading && customerId && !['export','import-vcf'].includes(customerId) && !await prisma.customer.count({ where: { id: customerId, advisorId: member.id } })) return NextResponse.json({ error: 'Kayıt erişimi yok' }, { status: 403 })
      if (!reading && !changedPropertyId && propertyId && propertyId !== 'nearby' && !await prisma.property.count({ where: { id: propertyId, OR: [{ portfolioAdvisorId: member.id }, { uploadedById: member.id }] } })) return NextResponse.json({ error: 'Portföy erişimi yok' }, { status: 403 })
      if (/^\/api\/customers\/(export|import-vcf)/.test(path)) return NextResponse.json({ error: 'Toplu işlem için yönetici yetkisi gerekli' }, { status: 403 })
      const meetingId = path.match(/^\/api\/crm\/meetings\/([^/]+)/)?.[1]
      if (meetingId && !await prisma.crmMeeting.count({ where: { id: meetingId, customer: { advisorId: member.id } } })) return NextResponse.json({ error: 'Görüşme erişimi yok' }, { status: 403 })
      const offerId = path.match(/^\/api\/crm\/property-offers\/([^/]+)/)?.[1]
      if (offerId && offerId !== 'photos' && !await prisma.customerPropertyOffer.count({ where: { id: offerId, customer: { advisorId: member.id } } })) return NextResponse.json({ error: 'Mülk erişimi yok' }, { status: 403 })
      const matchId = path.match(/^\/api\/crm\/smart-match\/([^/]+)/)?.[1]
      if (matchId && matchId !== 'run' && !await prisma.smartMatch.count({ where: { id: matchId, customer: { advisorId: member.id } } })) return NextResponse.json({ error: 'Eşleşme erişimi yok' }, { status: 403 })
      if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.headers.get('content-type')?.includes('application/json')) {
        const body = await req.clone().json().catch(() => null)
        if (body?.customerId && body.customerId !== assignedValuation?.customerId && !await prisma.customer.count({ where: { id: String(body.customerId), advisorId: member.id } })) return NextResponse.json({ error: 'Müşteri erişimi yok' }, { status: 403 })
        const ids = [body?.propertyId, ...(Array.isArray(body?.properties) ? body.properties.map((p: { propertyId?: unknown }) => p?.propertyId) : [])].filter((id): id is string => typeof id === 'string' && !!id && id !== assignedValuation?.propertyId && id !== assignedInspection?.propertyId)
        if (ids.length && await prisma.property.count({ where: { id: { in: [...new Set(ids)] }, OR: [{ portfolioAdvisorId: member.id }, { uploadedById: member.id }] } }) !== new Set(ids).size) return NextResponse.json({ error: 'Portföy erişimi yok' }, { status: 403 })
      }
    }
    if (path.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.headers.get('origin')
      const trusted = new Set([req.nextUrl.origin, process.env.NEXTAUTH_URL].filter(Boolean))
      if (process.env.NODE_ENV === 'development' && ['localhost', '127.0.0.1', '[::1]'].includes(req.nextUrl.hostname)) {
        for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
          const local = new URL(req.nextUrl.origin)
          local.hostname = hostname
          trusted.add(local.origin)
        }
      }
      if (req.headers.get('sec-fetch-site') === 'cross-site' || (origin && !trusted.has(origin))) return NextResponse.json({ error: 'Geçersiz istek kaynağı' }, { status: 403 })
    }
    if (path === '/') return NextResponse.redirect(new URL('/dashboards/analytics', req.url))
    const response = NextResponse.next()
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  } catch (error) {
    console.error('Access check failed', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Yetki kontrolü tamamlanamadı' }, { status: 503 })
  }
}
export const config = { matcher: ['/', '/api/:path*', '/panel/:path*', '/property/:path*', '/customers/:path*', '/owners/:path*', '/dashboards/:path*', '/pages/calendar/:path*', '/messages/:path*', '/profile/:path*', '/post/:path*'] }
