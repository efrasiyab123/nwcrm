import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Prim kuralları listesi. */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const activeOnly = searchParams.get('activeOnly') !== 'false'

    const rules = await prisma.commissionRule.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
    })
    const serialized = rules.map((r) => ({
      ...r,
      value: r.value != null ? Number(r.value) : null,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Commission rules GET error:', error)
    return NextResponse.json({ error: 'Prim kuralları alınamadı' }, { status: 500 })
  }
}

/** Yeni prim kuralı. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      name,
      description,
      whoApplies,
      whoAppliesConfig,
      validFrom,
      validTo,
      trigger,
      calculationType,
      matrah,
      value,
      tierConfig,
      applyStopaj,
      kdvDahil,
      splitType,
      order,
    } = body as {
      name?: string
      description?: string
      whoApplies?: string
      whoAppliesConfig?: object
      validFrom?: string
      validTo?: string
      trigger?: string
      calculationType?: string
      matrah?: string
      value?: number
      tierConfig?: object
      applyStopaj?: boolean
      kdvDahil?: boolean
      splitType?: string
      order?: number
    }

    if (!name?.trim()) return NextResponse.json({ error: 'Kural adı zorunludur' }, { status: 400 })

    const rule = await prisma.commissionRule.create({
      data: {
        name: name.trim(),
        description: description?.trim() ?? null,
        whoApplies: whoApplies ?? 'ROLE_BASED',
        whoAppliesConfig: whoAppliesConfig ?? undefined,
        validFrom: validFrom ? new Date(validFrom) : null,
        validTo: validTo ? new Date(validTo) : null,
        trigger: trigger ?? 'ON_CLOSING',
        calculationType: calculationType ?? 'PERCENT',
        matrah: matrah ?? 'COMMISSION_AMOUNT',
        value: value != null ? value : null,
        tierConfig: tierConfig ?? undefined,
        applyStopaj: applyStopaj ?? false,
        kdvDahil: kdvDahil ?? false,
        splitType: splitType ?? 'SINGLE',
        order: order ?? 0,
      },
    })
    return NextResponse.json({ ...rule, value: rule.value != null ? Number(rule.value) : null }, { status: 201 })
  } catch (error) {
    console.error('Commission rules POST error:', error)
    return NextResponse.json({ error: 'Prim kuralı oluşturulamadı' }, { status: 500 })
  }
}
