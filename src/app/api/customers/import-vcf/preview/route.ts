import { currentAccess } from '@/lib/access-control'
import { withCustomerOffice } from '@/lib/office-scope'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import {
  buildExistingPhoneIndex,
  buildImportPreview,
  type ParsedVcfEntry,
} from '@/lib/vcard-import'

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { contacts?: ParsedVcfEntry[] }
    const contacts = Array.isArray(body.contacts) ? body.contacts : []

    if (contacts.length === 0) {
      return NextResponse.json({ error: 'İçe aktarılacak kişi bulunamadı' }, { status: 400 })
    }
    if (contacts.length > 5000) {
      return NextResponse.json({ error: 'En fazla 5000 kişi içe aktarılabilir' }, { status: 400 })
    }

    // Only this office's contacts are listed as existing; other offices' names stay private.
    const viewer = await currentAccess(req)
    if (!viewer) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const existingRows = await prisma.customer.findMany({
      where: withCustomerOffice(viewer),
      select: { adSoyad: true, telefon: true, telefon2: true },
    })
    const existingIndex = buildExistingPhoneIndex(existingRows)
    const preview = buildImportPreview(contacts, existingIndex)
    return NextResponse.json(preview)
  } catch (error) {
    console.error('VCF import preview error:', error)
    return NextResponse.json({ error: 'Önizleme oluşturulamadı' }, { status: 500 })
  }
}
