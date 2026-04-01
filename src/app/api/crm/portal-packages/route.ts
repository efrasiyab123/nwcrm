import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const items = await prisma.customerPortalPackage.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    })
    return NextResponse.json(items)
  } catch (error) {
    console.error('Portal packages GET error:', error)
    return NextResponse.json({ error: 'Paketler getirilemedi' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      name?: string
      code?: string
      isActive?: boolean
      featureMatrix?: unknown
    }

    const name = String(body.name || '').trim()
    const code = String(body.code || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '_')

    if (!name) return NextResponse.json({ error: 'Paket adı zorunlu' }, { status: 400 })
    if (!code) return NextResponse.json({ error: 'Paket kodu zorunlu' }, { status: 400 })

    const created = await prisma.customerPortalPackage.create({
      data: {
        name,
        code,
        isActive: body.isActive ?? true,
        featureMatrix: body.featureMatrix ?? {},
      },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (error: unknown) {
    console.error('Portal packages POST error:', error)
    if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') {
      return NextResponse.json({ error: 'Bu paket kodu zaten kullanılıyor' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Paket oluşturulamadı' }, { status: 500 })
  }
}
