import { currentAccess } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logPersonnelAction } from '@/lib/personnel-action-log'
import {
  buildExistingPhoneIndex,
  buildImportPreview,
  findExistingByPhone,
  phoneMatchKey,
  validateVcfEntry,
  type ParsedVcfEntry,
  type VcfImportPreviewItem,
} from '@/lib/vcard-import'

function skippedSummary(items: VcfImportPreviewItem[]) {
  return items
    .filter((item) => item.status === 'duplicate' && item.matchedCustomer)
    .slice(0, 50)
    .map(
      (item) =>
        `${item.adSoyad} (${item.telefon}) → CRM'de: ${item.matchedCustomer!.adSoyad} (${item.matchedCustomer!.telefon})`
    )
}

export async function POST(req: NextRequest) {
  const importer = await currentAccess(req)
  if (!importer) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  try {
    const body = (await req.json()) as {
      contacts?: ParsedVcfEntry[]
      confirmed?: boolean
      skipDuplicates?: boolean
    }

    if (!body.confirmed) {
      return NextResponse.json({ error: 'İçe aktarma onayı gerekli' }, { status: 400 })
    }

    const contacts = Array.isArray(body.contacts) ? body.contacts : []
    const skipDuplicates = body.skipDuplicates !== false

    if (contacts.length === 0) {
      return NextResponse.json({ error: 'İçe aktarılacak kişi bulunamadı' }, { status: 400 })
    }
    if (contacts.length > 5000) {
      return NextResponse.json({ error: 'En fazla 5000 kişi içe aktarılabilir' }, { status: 400 })
    }

    const existingRows = await prisma.customer.findMany({
      select: { adSoyad: true, telefon: true, telefon2: true },
    })
    const existingIndex = buildExistingPhoneIndex(existingRows)
    const preview = buildImportPreview(contacts, existingIndex)

    const toImport = preview.items.filter((item) => item.status === 'new')

    let created = 0
    const errors: string[] = []

    for (const item of toImport) {
      const source = contacts[item.index]
      if (!source) continue

      const validated = validateVcfEntry(source)
      if (!validated.ok) {
        errors.push(`${item.adSoyad}: ${validated.reason}`)
        continue
      }

      if (findExistingByPhone(validated.telefon, existingIndex)) {
        continue
      }

      try {
        const customer = await prisma.customer.create({
          data: {
            officeId: importer.officeId,
            adSoyad: source.adSoyad.trim(),
            telefon: validated.telefon,
            telefon2: validated.telefon2 || null,
            email: source.email?.trim() || '',
            firmaAdi: source.firmaAdi?.trim() || null,
            ozelNot: source.not?.trim() || null,
            kaynak: 'Rehber içe aktarma',
            tip: source.firmaAdi ? 'Firma' : 'Kişi',
            durum: 'Aktif',
          },
        })

        const key = phoneMatchKey(validated.telefon)
        if (key) existingIndex.set(key, { adSoyad: customer.adSoyad, telefon: customer.telefon })
        if (validated.telefon2) {
          const key2 = phoneMatchKey(validated.telefon2)
          if (key2) existingIndex.set(key2, { adSoyad: customer.adSoyad, telefon: validated.telefon2 })
        }

        created++
        await logPersonnelAction(req, {
          action: 'CUSTOMER_CREATED',
          entityType: 'CUSTOMER',
          entityId: customer.id,
          entityLabel: customer.adSoyad,
          payload: { source: 'vcf_import', telefon: customer.telefon },
        })
      } catch (err) {
        console.error('VCF import row error:', err)
        errors.push(`${item.adSoyad}: kayıt oluşturulamadı`)
      }
    }

    const skippedExisting = preview.items.filter((i) => i.status === 'duplicate')
    const skippedInFile = preview.items.filter((i) => i.status === 'duplicate_in_file')

    return NextResponse.json({
      success: true,
      created,
      skippedExisting: skippedExisting.length,
      skippedInFile: skippedInFile.length,
      skippedDuplicates: skippedExisting.length + skippedInFile.length,
      invalid: preview.invalid,
      duplicateDetails: skippedSummary(preview.items),
      errors: errors.slice(0, 20),
    })
  } catch (error) {
    console.error('VCF import error:', error)
    return NextResponse.json({ error: 'İçe aktarma başarısız' }, { status: 500 })
  }
}
