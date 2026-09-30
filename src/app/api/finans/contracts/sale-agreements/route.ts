import { parseStoredDocument, isCatalogDocument, documentSections } from '@/lib/document-draft'
import { getDocumentTemplate } from '@/lib/document-catalog'
import { generateBrandedDocumentPdf } from '@/lib/sale-agreement-pdf'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess, permits, allRecords } from '@/lib/access-control'
import { AgreementValidationError } from '@/lib/sale-agreement'

export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 })
  if (!permits(member, 'finans.sozlesmeler.goruntule')) return NextResponse.json({ error: 'Yetkiniz bulunmuyor.' }, { status: 403 })
  const items = await prisma.saleAgreement.findMany({ where: allRecords(member.role) ? {} : { ownerId: member.id }, select: { id: true, title: true, updatedAt: true, data: true }, orderBy: { updatedAt: 'desc' }, take: 200 })
  return NextResponse.json(items.map(({data, ...item}) => ({...item, templateId: isCatalogDocument(data) ? data.templateId : (data as {kind?: string}).kind === 'SALE' ? 'alim_satim' : 'satis_takas'})), { headers: { 'Cache-Control': 'private, no-store' } })
}
export async function POST(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 })
  if (!permits(member, 'finans.sozlesmeler.duzenle')) return NextResponse.json({ error: 'Yetkiniz bulunmuyor.' }, { status: 403 })
  try {
    const data = parseStoredDocument(await req.json())
    const item = await prisma.saleAgreement.create({ data: { ownerId: member.id, title: data.title, data } })
    return NextResponse.json({ id: item.id, updatedAt: item.updatedAt }, { status: 201 })
  } catch (e) {
    return NextResponse.json({ error: e instanceof AgreementValidationError ? e.message : 'Sözleşme kaydedilemedi.' }, { status: e instanceof AgreementValidationError || e instanceof SyntaxError ? 400 : 500 })
  }
}
