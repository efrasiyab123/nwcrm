import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { Decimal } from '@prisma/client/runtime/library'

/** Manuel cari hareket (düzeltme, kur farkı, virman) */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { cashCariId, transactionDate, docType, docNo, description, debit, credit } = body as {
      cashCariId?: string
      transactionDate?: string
      docType?: string
      docNo?: string
      description?: string
      debit?: number
      credit?: number
    }
    if (!cashCariId || !transactionDate) {
      return NextResponse.json({ error: 'cashCariId ve transactionDate zorunlu' }, { status: 400 })
    }
    const validTypes = ['ADJUSTMENT_DEBIT', 'ADJUSTMENT_CREDIT', 'KUR_FARKI', 'VIRMAN']
    const type = docType && validTypes.includes(docType) ? docType : 'ADJUSTMENT_DEBIT'
    const d = Number(debit) || 0
    const c = Number(credit) || 0
    if (d === 0 && c === 0) {
      return NextResponse.json({ error: 'Borç veya alacak tutarı girilmeli' }, { status: 400 })
    }

    const cari = await prisma.cashCari.findUnique({ where: { id: cashCariId } })
    if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })

    const entry = await prisma.cariLedger.create({
      data: {
        cashCariId,
        transactionDate: new Date(transactionDate),
        docType: type,
        docNo: docNo?.trim() || null,
        description: description?.trim() || null,
        debit: new Decimal(d),
        credit: new Decimal(c),
      },
    })
    return NextResponse.json({
      id: entry.id,
      transactionDate: entry.transactionDate,
      docType: entry.docType,
      debit: Number(entry.debit),
      credit: Number(entry.credit),
    }, { status: 201 })
  } catch (error) {
    console.error('Cari ledger POST error:', error)
    return NextResponse.json({ error: 'Hareket eklenemedi' }, { status: 500 })
  }
}
