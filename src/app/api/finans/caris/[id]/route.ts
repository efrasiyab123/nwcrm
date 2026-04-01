import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { Prisma } from '@prisma/client'

/** Cari detay + bakiye (invoices ve payments üzerinden hesaplanır) */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const cari = await prisma.cashCari.findUnique({ where: { id } })
    if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })

    const invoices = await prisma.invoice.findMany({
      where: { cashCariId: id, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
      include: { payments: true },
    })

    let totalDebit = 0
    let totalCredit = 0
    for (const inv of invoices) {
      totalDebit += Number(inv.totalAmount)
      totalCredit += Number(inv.paidAmount)
    }
    const balance = totalDebit - totalCredit

    const openInvoices = invoices.filter(
      (inv) => Number(inv.paidAmount) < Number(inv.totalAmount)
    ).length

    return NextResponse.json({
      ...cari,
      riskLimit: cari.riskLimit != null ? Number(cari.riskLimit) : null,
      defaultTevkifat: cari.defaultTevkifat != null ? Number(cari.defaultTevkifat) : null,
      balance,
      totalDebit,
      totalCredit,
      openInvoicesCount: openInvoices,
    })
  } catch (error) {
    console.error('Cari detail error:', error)
    return NextResponse.json({ error: 'Cari detayı alınamadı' }, { status: 500 })
  }
}

/** Cari güncelle (kart alanları + durum) */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const cari = await prisma.cashCari.findUnique({ where: { id } })
    if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const {
      name,
      type,
      vknTckn,
      vergiDairesi,
      address,
      phone,
      email,
      description,
      specialties,
      score,
      isActiveWorker,
      status,
      iban,
      defaultCurrency,
      riskLimit,
      defaultDueDays,
      defaultVatProfile,
      defaultTevkifat,
    } = body as {
      name?: string
      type?: string
      vknTckn?: string
      vergiDairesi?: string
      address?: string
      phone?: string
      email?: string
      description?: string
      specialties?: string[] | null
      score?: number
      isActiveWorker?: boolean
      status?: string
      iban?: string
      defaultCurrency?: string
      riskLimit?: number
      defaultDueDays?: number
      defaultVatProfile?: string
      defaultTevkifat?: number
    }

    const validTypes = ['Musteri', 'Tedarikci', 'Personel', 'ResmiKurum', 'Diger']
    const validStatus = ['ACTIVE', 'BLOCKED', 'LEGAL_PROCESS', 'BLACKLISTED']
    const update: Record<string, unknown> = {}
    if (name !== undefined) update.name = String(name).trim()
    if (type !== undefined) update.type = validTypes.includes(type) ? type : cari.type
    if (vknTckn !== undefined) update.vknTckn = vknTckn?.trim() || null
    if (vergiDairesi !== undefined) update.vergiDairesi = vergiDairesi?.trim() || null
    if (address !== undefined) update.address = address?.trim() || null
    if (phone !== undefined) update.phone = phone?.trim() || null
    if (email !== undefined) update.email = email?.trim() || null
    if (description !== undefined) update.description = description?.trim() || null
    if (specialties !== undefined) update.specialties = Array.isArray(specialties) ? specialties.filter((x) => typeof x === 'string' && x.trim()) : null
    if (score !== undefined) update.score = score == null ? 0 : Number(score)
    if (isActiveWorker !== undefined) update.isActiveWorker = !!isActiveWorker
    if (status !== undefined) update.status = validStatus.includes(status) ? status : cari.status
    if (iban !== undefined) update.iban = iban?.trim() || null
    if (defaultCurrency !== undefined) update.defaultCurrency = defaultCurrency || null
    if (riskLimit !== undefined) update.riskLimit = riskLimit == null ? null : new Prisma.Decimal(Number(riskLimit))
    if (defaultDueDays !== undefined) update.defaultDueDays = defaultDueDays == null ? null : Number(defaultDueDays)
    if (defaultVatProfile !== undefined) update.defaultVatProfile = defaultVatProfile || null
    if (defaultTevkifat !== undefined) update.defaultTevkifat = defaultTevkifat == null ? null : new Prisma.Decimal(Number(defaultTevkifat))

    const updated = await prisma.cashCari.update({
      where: { id },
      data: update as never,
    })
    return NextResponse.json({
      ...updated,
      riskLimit: updated.riskLimit != null ? Number(updated.riskLimit) : null,
      defaultTevkifat: updated.defaultTevkifat != null ? Number(updated.defaultTevkifat) : null,
    })
  } catch (error) {
    console.error('Cari PATCH error:', error)
    return NextResponse.json({ error: 'Cari güncellenemedi' }, { status: 500 })
  }
}
