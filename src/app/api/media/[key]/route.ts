import { mediaPreview } from '@/lib/media-preview'
import { createHash } from 'node:crypto'
import { currentAccess } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { allRecords } from '@/lib/access-control'
import { ownsOfficeRecord } from '@/lib/office-scope'
import { decryptPrivateMedia, isPrivateMediaKey } from '@/lib/private-media'

export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    const { key } = await params
    const mediaKey = decodeURIComponent(key)

    const actor = await currentAccess(req)
    if (isPrivateMediaKey(mediaKey)) return privateDocument(mediaKey, actor)
    const attachment = await prisma.assistantAttachment.findUnique({ where: { mediaKey }, select: { propertyId: true, conversation: { select: { userId: true } } } })
    if (attachment && !attachment.propertyId && actor?.id !== attachment.conversation.userId) return NextResponse.json({ error: 'Dosya erişimi yok' }, { status: 403 })
    if (!actor) {
      const token = req.nextUrl.searchParams.get('selection') || ''
      const shared = /^[A-Za-z0-9_-]{43}$/.test(token)
        ? await prisma.crmSharedSelection.findFirst({
            where: { tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: { gt: new Date() }, revokedAt: null },
          })
        : null
      const allowed = await prisma.property.count({
        where: {
          deletedAt: null,
          // Web sitesindeki "yayında" kuralıyla birebir aynı (nw-website listingFilters): aksi halde
          // sitede görünen bir ilanın fotoğrafı 403 alıp kırık görünür (ör. durumu "Draft" kalmış kopya ilan).
          status: { notIn: ['Deleted', 'Archived', 'Sold'] },
          ...(shared ? { id: { in: shared.propertyIds } } : { publishOnWebsite: true }),
          OR: [
            { mainimage: mediaKey },
            { mainimage: `/api/media/${mediaKey}` },
            // Gösterim belgesindeki video QR kodu müşterinin telefonunda oturumsuz açılır.
            { promoVideo: { in: [mediaKey, `/api/media/${mediaKey}`] } },
            { images: { some: { url: { in: [mediaKey, `/api/media/${mediaKey}`] } } } },
            // Kat planı web sitesindeki ilan detayında gösterilir.
            { extra: { path: ['floorPlan'], equals: mediaKey } },
            { extra: { path: ['floorPlan'], equals: `/api/media/${mediaKey}` } },
          ],
        },
      })
      if (!allowed) return NextResponse.json({ error: 'Dosya erişimi yok' }, { status: 403 })
    }
    const media = await prisma.storedMedia.findUnique({
      where: { mediaKey },
      select: { mimeType: true, size: true, createdAt: true },
    })

    if (!media) {
      return NextResponse.json({ error: 'Dosya bulunamadı' }, { status: 404 })
    }

    const requestedWidth = req.nextUrl.searchParams.get('w')
    const width = requestedWidth === '320' ? 320 : requestedWidth === '1280' ? 1280 : null
    const preview = width && /^image\/(jpeg|png|webp|avif|gif)$/.test(media.mimeType)
    const etag =
      '"' +
      createHash('sha256')
        .update(`${mediaKey}:${media.size}:${media.createdAt.toISOString()}:${preview ? width : 'original'}:v1`)
        .digest('hex') +
      '"'
    const headers = { 'Cache-Control': 'private, no-cache', ETag: etag, Vary: 'Cookie', 'Last-Modified': media.createdAt.toUTCString() }
    // Authorization above still runs before returning 304 (including revoked selections).
    if (req.headers.get('if-none-match') === etag) return new NextResponse(null, { status: 304, headers })
    const load = async () => {
      const row = await prisma.storedMedia.findUnique({ where: { mediaKey }, select: { content: true } })
      if (!row) throw new Error('Media removed')
      return row.content
    }
    const content = preview ? await mediaPreview(etag, width!, load) : await load()
    return new NextResponse(new Uint8Array(content), {
      status: 200,
      headers: {
        ...headers,
        'Content-Type': preview ? 'image/webp' : media.mimeType || 'application/octet-stream',
        'Content-Length': String(content.length),
      },
    })
  } catch (error) {
    console.error('Get media error:', error)
    return NextResponse.json({ error: 'Dosya okunamadı' }, { status: 500 })
  }
}

/**
 * Encrypted documents: only the uploader, the listing's uploader / portfolio advisor and the
 * managers of the office that owns the listing may open them. Never cached by the browser.
 */
async function privateDocument(mediaKey: string, actor: Awaited<ReturnType<typeof currentAccess>>) {
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const media = await prisma.storedMedia.findUnique({ where: { mediaKey }, select: { mimeType: true, originalName: true, ownerUserId: true, content: true } })
  if (!media) return NextResponse.json({ error: 'Dosya bulunamadı' }, { status: 404 })
  let allowed = media.ownerUserId === actor.id
  if (!allowed) {
    const attached = await prisma.propertyDocument.findMany({
      where: { url: { in: [mediaKey, `/api/media/${mediaKey}`, `/api/media/${encodeURIComponent(mediaKey)}`] } },
      select: { property: { select: { officeId: true, uploadedById: true, portfolioAdvisorId: true } } },
    })
    allowed = attached.some(
      ({ property }) =>
        ownsOfficeRecord(actor, property.officeId) && (allRecords(actor.role) || property.uploadedById === actor.id || property.portfolioAdvisorId === actor.id),
    )
  }
  if (!allowed) return NextResponse.json({ error: 'Bu belgeyi görme yetkiniz yok' }, { status: 403 })
  const content = decryptPrivateMedia(media.content, mediaKey)
  const fileName = (media.originalName || mediaKey).replace(/[^\w.\- ]+/g, '_')
  return new NextResponse(new Uint8Array(content), {
    status: 200,
    headers: {
      'Content-Type': media.mimeType || 'application/octet-stream',
      'Content-Length': String(content.length),
      'Content-Disposition': `inline; filename="${fileName}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
