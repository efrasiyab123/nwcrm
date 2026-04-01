import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params
    const body = (await req.json().catch(() => ({}))) as {
      name?: string
      code?: string
      isActive?: boolean
      featureMatrix?: unknown
    }

    const data: Record<string, unknown> = {}
    if (typeof body.name === 'string') data.name = body.name.trim()
    if (typeof body.code === 'string') data.code = body.code.trim().toUpperCase().replace(/\s+/g, '_')
    if (typeof body.isActive === 'boolean') data.isActive = body.isActive
    if (body.featureMatrix !== undefined) data.featureMatrix = body.featureMatrix

    const updated = await prisma.customerPortalPackage.update({
      where: { id },
      data,
    })

    return NextResponse.json(updated)
  } catch (error: unknown) {
    console.error('Portal packages PATCH error:', error)
    if (typeof error === 'object' && error && 'code' in error && error.code === 'P2025') {
      return NextResponse.json({ error: 'Paket bulunamadı' }, { status: 404 })
    }
    if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') {
      return NextResponse.json({ error: 'Bu paket kodu zaten kullanılıyor' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Paket güncellenemedi' }, { status: 500 })
  }
}
