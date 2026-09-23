import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { prisma } from '@/lib/db'
import { crmCurrentMember } from '@/lib/crm-current-member'
export async function POST(req: NextRequest) {
  try {
    if (!(await crmCurrentMember(req))) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const file = (await req.formData()).get('file')
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024)
      return NextResponse.json({ error: 'En fazla 10 MB boyutunda fotoğraf seçin.' }, { status: 400 })
    let content: Buffer
    try {
      content = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40000000 })
        .rotate()
        .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer()
    } catch {
      return NextResponse.json({ error: 'Fotoğraf okunamadı. JPG, PNG veya WebP deneyin.' }, { status: 400 })
    }
    const mediaKey = `offer_${randomUUID()}.jpg`
    await prisma.storedMedia.create({
      data: { mediaKey, originalName: file.name.slice(0, 200), mimeType: 'image/jpeg', size: content.length, content },
    })
    return NextResponse.json({ url: `/api/media/${mediaKey}` }, { status: 201 })
  } catch (e) {
    console.error('Offer photo upload', e)
    return NextResponse.json({ error: 'Fotoğraf yüklenemedi.' }, { status: 500 })
  }
}
