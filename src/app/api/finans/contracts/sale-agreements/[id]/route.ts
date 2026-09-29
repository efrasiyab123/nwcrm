import { parseStoredDocument, isCatalogDocument, documentSections } from '@/lib/document-draft'
import { getDocumentTemplate } from '@/lib/document-catalog'
import { generateBrandedDocumentPdf } from '@/lib/sale-agreement-pdf'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess, permits, allRecords } from '@/lib/access-control'
import { AgreementValidationError } from '@/lib/sale-agreement'
import { generateSaleAgreementPdf } from '@/lib/sale-agreement-pdf'

type Context = { params: Promise<{ id: string }> }
export async function GET(req: NextRequest, ctx: Context) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 })
  if (!permits(member, 'finans.sozlesmeler.goruntule')) return NextResponse.json({ error: 'Yetkiniz bulunmuyor.' }, { status: 403 })
  const { id } = await ctx.params
  const item = await prisma.saleAgreement.findFirst({ where: { id, ...(allRecords(member.role) ? {} : { ownerId: member.id }) } })
  if (!item) return NextResponse.json({ error: 'Sözleşme bulunamadı.' }, { status: 404 })
  if (req.nextUrl.searchParams.get('format') !== 'pdf') return NextResponse.json(item, { headers: { 'Cache-Control': 'private, no-store' } })
  try {
    const data = parseStoredDocument(item.data, true)
    const pdf = await (isCatalogDocument(data) ? generateBrandedDocumentPdf(getDocumentTemplate(data.templateId)!.title, documentSections(data), data.parties.filter(p => p.name).map(p => ({...p, label: getDocumentTemplate(data.templateId)!.parties[data.parties.indexOf(p)]}))) : generateSaleAgreementPdf(data))
    return new NextResponse(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="new-world-sozlesme-${id.replace(/[^a-zA-Z0-9-]/g, '')}.pdf"`, 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    return NextResponse.json({ error: e instanceof AgreementValidationError ? e.message : 'PDF oluşturulamadı.' }, { status: e instanceof AgreementValidationError ? 400 : 500 })
  }
}
export async function PUT(req: NextRequest, ctx: Context) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 })
  if (!permits(member, 'finans.sozlesmeler.duzenle')) return NextResponse.json({ error: 'Yetkiniz bulunmuyor.' }, { status: 403 })
  const { id } = await ctx.params
  try {
    const data = parseStoredDocument(await req.json())
    const result = await prisma.saleAgreement.updateMany({ where: { id, ...(allRecords(member.role) ? {} : { ownerId: member.id }) }, data: { title: data.title, data } })
    if (!result.count) return NextResponse.json({ error: 'Sözleşme bulunamadı.' }, { status: 404 })
    return NextResponse.json({ id })
  } catch (e) {
    return NextResponse.json({ error: e instanceof AgreementValidationError ? e.message : 'Sözleşme kaydedilemedi.' }, { status: e instanceof AgreementValidationError || e instanceof SyntaxError ? 400 : 500 })
  }
}
