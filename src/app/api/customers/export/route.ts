import { currentAccess, allRecords } from '@/lib/access-control'
import { withCustomerOffice } from '@/lib/office-scope'
import { applyCustomerSearch } from '@/lib/customer-search-where'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { buildCustomerListWhere } from '@/lib/customer-list-where'
import { customersToVcf, customersToXlsx, customersToXlsxZip } from '@/lib/customer-export'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const EXPORT_SELECT = {
  adSoyad: true,
  firmaAdi: true,
  tip: true,
  durum: true,
  telefon: true,
  telefon2: true,
  email: true,
  ulke: true,
  sehir: true,
  ilce: true,
  mahalle: true,
  adres: true,
  kaynak: true,
  createdAt: true,
} as const

function normalizeFormat(raw: string | null): 'xlsx' | 'vcf' | null {
  const format = (raw || 'xlsx').toLowerCase()
  if (format === 'xlsx' || format === 'xls' || format === 'excel' || format === 'csv') return 'xlsx'
  if (format === 'vcf') return 'vcf'
  return null
}

function parseBatchSize(raw: string | null): number | null {
  if (!raw?.trim()) return null
  const n = Number.parseInt(raw, 10)
  if (!Number.isFinite(n) || n < 1 || n > 500) return null
  return n
}

/** Aktif filtrelerle müşteri dışa aktar (xlsx | vcf). Talepler dahil değil. */
export async function GET(req: NextRequest) {
  try {
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { searchParams } = new URL(req.url)
    const format = normalizeFormat(searchParams.get('format'))
    if (!format) {
      return NextResponse.json({ error: 'format=xlsx veya format=vcf olmalı' }, { status: 400 })
    }

    const batchSize = parseBatchSize(searchParams.get('batchSize'))
    if (searchParams.get('batchSize') && batchSize === null) {
      return NextResponse.json({ error: 'batchSize 1–500 arasında olmalı' }, { status: 400 })
    }

    const params: Record<string, string | undefined> = {}
    searchParams.forEach((value, key) => {
      if (key === 'format' || key === 'page' || key === 'pageSize' || key === 'batchSize') return
      params[key] = value
    })

    const where = await applyCustomerSearch(prisma, withCustomerOffice(member, { ...buildCustomerListWhere(params), ...(!allRecords(member.role) ? { advisorId: member.id } : {}) }), params.q)
    const rows = await prisma.customer.findMany({
      where,
      select: EXPORT_SELECT,
      orderBy: { adSoyad: 'asc' },
    })

    const stamp = new Date().toISOString().slice(0, 10)
    const count = rows.length

    if (format === 'vcf') {
      const body = customersToVcf(rows)
      return new NextResponse(body, {
        headers: {
          'Content-Type': 'text/vcard; charset=utf-8',
          'Content-Disposition': `attachment; filename="musteriler-rehber-${count}-${stamp}.vcf"`,
          'Cache-Control': 'no-store',
        },
      })
    }

    if (batchSize) {
      const fileCount = Math.ceil(count / batchSize) || 1
      const buffer = await customersToXlsxZip(rows, batchSize)
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="musteriler-${count}-${fileCount}x${batchSize}-${stamp}.zip"`,
          'Cache-Control': 'no-store',
        },
      })
    }

    const buffer = customersToXlsx(rows)
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="musteriler-${count}-${stamp}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('Customer export error:', error)
    return NextResponse.json({ error: 'Dışa aktarma başarısız' }, { status: 500 })
  }
}
