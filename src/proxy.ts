import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, apiPermission, pagePermission, permits, allRecords } from '@/lib/access-control'
import { prisma } from '@/lib/db'
export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname
  if (path.startsWith('/api/auth/') || path.startsWith('/api/public/') || path.startsWith('/api/field-inspections/public/') ||
      (path.startsWith('/api/media/') && req.method === 'GET') || path === '/api/whatsapp/webhook' || path === '/api/reminders/dispatch' || path === '/api/analytics/visit') return NextResponse.next()
  try {
    const member = await currentAccess(req)
    if (!member) return path.startsWith('/api/') ? NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 }) : NextResponse.redirect(new URL('/auth/sign-in', req.url))
    if (path.startsWith('/api/') && !permits(member, apiPermission(path, req.method))) return NextResponse.json({ error: 'Bu işlem için yetkiniz bulunmuyor' }, { status: 403 })
    if (!path.startsWith('/api/')) {
      const permission = pagePermission(path)
      if (permission && !permits(member, permission))
        return new NextResponse('Bu ekran için yetkiniz bulunmuyor.', { status: 403 })
    }
    if (!allRecords(member.role)) {
      const customerId = path.match(/^\/api\/customers\/([^/]+)/)?.[1] || (path.startsWith('/customers/details') ? req.nextUrl.searchParams.get('id') : req.nextUrl.searchParams.get('customerId'))
      const propertyId = path.match(/^\/api\/properties\/([^/]+)/)?.[1] || path.match(/^\/property\/(?:details|edit)\/([^/]+)/)?.[1] || req.nextUrl.searchParams.get('propertyId')
      if (customerId && !['export','import-vcf'].includes(customerId) && !await prisma.customer.count({ where: { id: customerId, advisorId: member.id } })) return NextResponse.json({ error: 'Kayıt erişimi yok' }, { status: 403 })
      if (propertyId && propertyId !== 'nearby' && !await prisma.property.count({ where: { id: propertyId, OR: [{ portfolioAdvisorId: member.id }, { uploadedById: member.id }] } })) return NextResponse.json({ error: 'Portföy erişimi yok' }, { status: 403 })
      if (/^\/api\/customers\/(export|import-vcf)/.test(path)) return NextResponse.json({ error: 'Toplu işlem için yönetici yetkisi gerekli' }, { status: 403 })
      const meetingId = path.match(/^\/api\/crm\/meetings\/([^/]+)/)?.[1]
      if (meetingId && !await prisma.crmMeeting.count({ where: { id: meetingId, customer: { advisorId: member.id } } })) return NextResponse.json({ error: 'Görüşme erişimi yok' }, { status: 403 })
      const offerId = path.match(/^\/api\/crm\/property-offers\/([^/]+)/)?.[1]
      if (offerId && offerId !== 'photos' && !await prisma.customerPropertyOffer.count({ where: { id: offerId, customer: { advisorId: member.id } } })) return NextResponse.json({ error: 'Mülk erişimi yok' }, { status: 403 })
      const matchId = path.match(/^\/api\/crm\/smart-match\/([^/]+)/)?.[1]
      if (matchId && matchId !== 'run' && !await prisma.smartMatch.count({ where: { id: matchId, customer: { advisorId: member.id } } })) return NextResponse.json({ error: 'Eşleşme erişimi yok' }, { status: 403 })
      if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.headers.get('content-type')?.includes('application/json')) {
        const body = await req.clone().json().catch(() => null)
        if (body?.customerId && !await prisma.customer.count({ where: { id: String(body.customerId), advisorId: member.id } })) return NextResponse.json({ error: 'Müşteri erişimi yok' }, { status: 403 })
        const ids = [body?.propertyId, ...(Array.isArray(body?.properties) ? body.properties.map((p: { propertyId?: unknown }) => p?.propertyId) : [])].filter((id): id is string => typeof id === 'string' && !!id)
        if (ids.length && await prisma.property.count({ where: { id: { in: [...new Set(ids)] }, OR: [{ portfolioAdvisorId: member.id }, { uploadedById: member.id }] } }) !== new Set(ids).size) return NextResponse.json({ error: 'Portföy erişimi yok' }, { status: 403 })
      }
    }
    if (path.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.headers.get('origin')
      const trusted = new Set([req.nextUrl.origin, process.env.NEXTAUTH_URL].filter(Boolean))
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
