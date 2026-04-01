import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ customerId: string }> }) {
  try {
    const { customerId } = await ctx.params
    const body = (await req.json().catch(() => ({}))) as {
      packageId?: string
      status?: string
      panelEnabled?: boolean
      expiresAt?: string | null
    }

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, tip: true, durum: true },
    })
    if (!customer) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
    if (customer.tip !== 'Malik') {
      return NextResponse.json({ error: 'Üyelik sadece malik kayıtlarına atanabilir' }, { status: 400 })
    }
    if (customer.durum !== 'Aktif') return NextResponse.json({ error: 'Sadece aktif müşteri üyelik alabilir' }, { status: 400 })

    const packageId = String(body.packageId || '').trim()
    if (!packageId) return NextResponse.json({ error: 'Paket seçimi zorunlu' }, { status: 400 })

    const pkg = await prisma.customerPortalPackage.findUnique({ where: { id: packageId } })
    if (!pkg) return NextResponse.json({ error: 'Paket bulunamadı' }, { status: 404 })

    const status = typeof body.status === 'string' ? body.status : 'PENDING'
    const panelEnabled = body.panelEnabled === true && status === 'APPROVED'
    const approvedAt = status === 'APPROVED' ? new Date() : null
    const expiresAt =
      body.expiresAt === null ? null : typeof body.expiresAt === 'string' && body.expiresAt ? new Date(body.expiresAt) : undefined

    const membership = await prisma.customerPortalMembership.upsert({
      where: { customerId },
      update: {
        packageId,
        status,
        panelEnabled,
        approvedAt,
        expiresAt,
        packageFeatureSnapshot: pkg.featureMatrix ?? {},
      },
      create: {
        customerId,
        packageId,
        status,
        panelEnabled,
        approvedAt,
        expiresAt: expiresAt === undefined ? null : expiresAt,
        packageFeatureSnapshot: pkg.featureMatrix ?? {},
      },
      include: {
        customer: { select: { id: true, adSoyad: true, telefon: true, email: true, durum: true } },
        package: { select: { id: true, name: true, code: true, isActive: true } },
      },
    })

    await prisma.customerPortalAuditLog.create({
      data: {
        customerId,
        action: 'MEMBERSHIP_UPDATED',
        actor: 'admin',
        payload: { packageId, status, panelEnabled, expiresAt: expiresAt ?? null },
      },
    })

    return NextResponse.json(membership)
  } catch (error) {
    console.error('Portal membership PATCH error:', error)
    return NextResponse.json({ error: 'Üyelik güncellenemedi' }, { status: 500 })
  }
}
