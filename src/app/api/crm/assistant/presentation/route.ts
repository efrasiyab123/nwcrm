import { NextRequest, NextResponse } from 'next/server'
import PDFDocument from 'pdfkit'
import path from 'node:path'
import sharp from 'sharp'
import { prisma } from '@/lib/db'
import { currentAccess, permits } from '@/lib/access-control'
import { propertyScope } from '@/lib/crm-assistant-data'
export const runtime = 'nodejs'
export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'ilan.goruntule')) return NextResponse.json({ error: 'İlan erişimi gerekli.' }, { status: 403 })
  const ids = [...new Set((req.nextUrl.searchParams.get('ids') || '').split(',').filter(Boolean))]
  if (!ids.length || ids.length > 10) return NextResponse.json({ error: '1–10 ilan seçin.' }, { status: 400 })
  const rows = await prisma.property.findMany({
    where: { AND: [propertyScope(actor), { id: { in: ids } }] },
    select: {
      id: true,
      title: true,
      city: true,
      district: true,
      rooms: true,
      sqftGross: true,
      sqftNet: true,
      price: true,
      currency: true,
      mainimage: true,
    },
  })
  if (rows.length !== ids.length) return NextResponse.json({ error: 'İlanlardan birine erişiminiz yok.' }, { status: 403 })
  const doc = new PDFDocument({ size: 'A4', margin: 45, autoFirstPage: false }),
    chunks: Buffer[] = []
  const ready = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (c) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
  doc.font(path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf'))
  for (const id of ids) {
    const p = rows.find((r) => r.id === id)!
    doc.addPage()
    doc.fontSize(12).fillColor('#1260b0').text('NEW WORLD EMLAK')
    doc.moveDown()
    doc.fontSize(20).fillColor('#172433').text(p.title)
    doc.moveDown()
    if (p.mainimage?.startsWith('db_')) {
      const media = await prisma.storedMedia.findUnique({ where: { mediaKey: p.mainimage }, select: { content: true } })
      if (media) {
        try {
          const image = await sharp(media.content).resize({ width: 1200, height: 700, fit: 'inside' }).jpeg().toBuffer()
          doc.image(image, 45, doc.y, { fit: [500, 260] })
          doc.y += 275
        } catch {
          /* A missing preview must not hide the property facts. */
        }
      }
    }
    doc
      .fontSize(12)
      .text(
        [
          `${p.city || 'Şehir belirtilmemiş'} / ${p.district || 'İlçe belirtilmemiş'}`,
          `Oda: ${p.rooms || 'Belirtilmemiş'}`,
          `Brüt: ${p.sqftGross ?? '?'} m² · Net: ${p.sqftNet ?? '?'} m²`,
          `Fiyat: ${p.price == null ? 'Belirtilmemiş' : p.price.toLocaleString('tr-TR') + ' ' + p.currency}`,
        ].join('\n'),
        { lineGap: 8 },
      )
    doc.moveDown()
    doc
      .fontSize(9)
      .fillColor('#596575')
      .text('Hazırlanma: ' + new Date().toLocaleDateString('tr-TR') + '\nFiyat ve müsaitlik görüşme sırasında teyit edilir.\nKayıt: ' + p.id)
  }
  doc.end()
  return new NextResponse(new Uint8Array(await ready), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="new-world-portfoy.pdf"',
      'Cache-Control': 'private, no-store',
    },
  })
}
