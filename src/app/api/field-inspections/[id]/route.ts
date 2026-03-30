import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import {
  buildDebtLienAlerts,
  buildPublicReportPayload,
  calculateRiskScore,
  countIssuesFromCheckItems,
  generatePublicSlug,
  getLegalFlags,
} from '@/lib/field-inspection-utils'
import { FieldInspectionStatus, InspectionItemStatus } from '@prisma/client'

const includeFull = {
  property: {
    select: {
      id: true,
      title: true,
      city: true,
      district: true,
      neighborhood: true,
      address: true,
      status: true,
      deletedAt: true,
      latitude: true,
      longitude: true,
    },
  },
  rooms: { orderBy: { order: 'asc' as const }, include: { checkItems: true, media: true } },
  checkItems: true,
  media: true,
  alerts: true,
  publicReport: true,
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const inspection = await prisma.fieldInspection.findUnique({
      where: { id },
      include: includeFull,
    })
    if (!inspection) return NextResponse.json({ error: 'Saha kontrolü bulunamadı' }, { status: 404 })
    return NextResponse.json(inspection)
  } catch (error) {
    console.error('Field inspection GET error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await req.json()
    const inspection = await prisma.fieldInspection.findUnique({
      where: { id },
      include: { checkItems: true, rooms: true },
    })
    if (!inspection) return NextResponse.json({ error: 'Saha kontrolü bulunamadı' }, { status: 404 })

    const action = body.action as string | undefined

    if (action === 'assign') {
      const assignedTo = body.assignedTo as string | undefined
      if (!assignedTo) return NextResponse.json({ error: 'assignedTo zorunlu' }, { status: 400 })
      if (inspection.status !== 'REQUESTED') {
        return NextResponse.json({ error: 'Sadece REQUESTED durumunda personel atanır' }, { status: 400 })
      }
      const updated = await prisma.fieldInspection.update({
        where: { id },
        data: { status: 'ASSIGNED', assignedTo },
        include: includeFull,
      })
      return NextResponse.json({ success: true, record: updated })
    }

    if (action === 'start') {
      if (inspection.status !== 'ASSIGNED') {
        return NextResponse.json({ error: 'Sadece ASSIGNED durumunda başlatılır' }, { status: 400 })
      }
      const updated = await prisma.fieldInspection.update({
        where: { id },
        data: { status: 'IN_PROGRESS', startedAt: new Date() },
        include: includeFull,
      })
      return NextResponse.json({ success: true, record: updated })
    }

    if (action === 'complete') {
      if (inspection.status !== 'IN_PROGRESS' && inspection.status !== 'NEEDS_INFO') {
        return NextResponse.json({ error: 'Sadece IN_PROGRESS veya NEEDS_INFO iken tamamlanır' }, { status: 400 })
      }
      const full = await prisma.fieldInspection.findUnique({
        where: { id },
        include: { media: true },
      })
      const items = await prisma.inspectionCheckItem.findMany({ where: { inspectionId: id } })
      const legalData = full?.legalData as Record<string, unknown> | null
      const resultData = (body.resultData ?? full?.resultData) as Record<string, unknown> | null
      const media = full?.media ?? []

      const missing: string[] = []
      const av = full?.addressVerified
      const addressVerifiedOk =
        av === true ||
        av === false ||
        av === 'E' ||
        av === 'H' ||
        (typeof av === 'string' && av.length > 0)
      if (!addressVerifiedOk) missing.push('Adres doğruluğu seçilmedi')
      if (!media.some((m) => m.category === 'identity')) missing.push('Bina girişi fotoğrafı yüklenmedi')
      const tapuTypeRaw = legalData?.tapuType
      const tapuType =
        typeof tapuTypeRaw === 'string' ? tapuTypeRaw.trim() : tapuTypeRaw != null ? String(tapuTypeRaw).trim() : ''
      if (!tapuType) missing.push('Tapu türü seçilmedi')
      const legalYes = ['hasIpotek', 'hasHaciz', 'hasIntifa', 'aileKonutuSerhiVar', 'belediyeBorcuVar', 'aidatBorcuVar'] as const
      const anyVar = legalYes.some((k) => legalData?.[k] === 'E' || legalData?.[k] === true)
      if (anyVar && !media.some((m) => m.category === 'legal')) missing.push('Borç/Şerh "Var" seçildi; belge yüklenmedi')
      const minorMajor = items.filter((c) => c.status === 'MINOR' || c.status === 'MAJOR')
      for (const c of minorMajor) {
        if (!c.note?.trim()) missing.push(`"${c.itemLabel}" için not eksik`)
        if (!media.some((m) => m.checkItemId === c.id)) missing.push(`"${c.itemLabel}" için fotoğraf eksik`)
      }
      if (!(resultData?.generalAssessment as string)?.trim()) missing.push('Genel değerlendirme seçilmedi')
      if (resultData?.suitableForSale !== true && resultData?.suitableForSale !== false) missing.push('Satışa uygun mu? seçilmedi')
      if (missing.length > 0) {
        return NextResponse.json(
          { error: 'Tamamlamak için eksik maddeleri tamamlayın', missing },
          { status: 400 }
        )
      }

      const { minor, major } = countIssuesFromCheckItems(items)
      const legal = getLegalFlags(legalData ?? null)
      const { score, level } = calculateRiskScore({
        minorCount: minor,
        majorCount: major,
        debtAidatBelediye: legal.debtAidatBelediye,
        hasIpotek: legal.hasIpotek,
        hasHacizOrAileSerhi: legal.hasHacizOrAileSerhi,
      })
      const updates: Record<string, unknown> = {
        status: 'COMPLETED',
        completedAt: new Date(),
        ...(resultData && { resultData }),
        totalIssuesCount: minor + major,
        riskScore: score,
        riskLevel: level,
        debtFlag: legal.debtAidatBelediye,
        lienFlag: legal.hasIpotek || legal.hasHacizOrAileSerhi,
        legalFlag: legal.hasHacizOrAileSerhi,
        requiresExtraApproval: legal.debtAidatBelediye || legal.hasIpotek || legal.hasHacizOrAileSerhi,
      }
      const updated = await prisma.fieldInspection.update({
        where: { id },
        data: updates as never,
        include: includeFull,
      })
      return NextResponse.json({ success: true, record: updated })
    }

    if (action === 'approve') {
      if (inspection.status !== 'COMPLETED') {
        return NextResponse.json({ error: 'Sadece COMPLETED durumunda onaylanır' }, { status: 400 })
      }
      const approvedBy = body.approvedBy as string | undefined
      const publishReady = body.publishReady === true
      const updated = await prisma.fieldInspection.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedAt: new Date(),
          approvedBy: approvedBy || null,
          publishReady,
        },
        include: includeFull,
      })
      const slug = generatePublicSlug()
      const resultData = (updated.resultData ?? {}) as Record<string, unknown>
      const roomsWithItems = (updated as { rooms?: { id: string; roomName: string; checkItems?: { id: string; itemLabel: string; status: string; note: string | null }[] }[] }).rooms ?? []
      const allMedia = await prisma.inspectionMedia.findMany({
        where: { inspectionId: id },
        select: { category: true, path: true, caption: true, checkItemId: true },
      })
      const mediaByCategory: Record<string, { path: string; caption?: string | null }[]> = {}
      for (const m of allMedia) {
        const cat = m.category ?? 'other'
        if (!mediaByCategory[cat]) mediaByCategory[cat] = []
        mediaByCategory[cat].push({ path: m.path, caption: m.caption ?? null })
      }
      const roomsForReport = roomsWithItems.map((r) => ({
        roomName: r.roomName,
        items: (r.checkItems ?? [])
          .filter((c) => c.status === 'MINOR' || c.status === 'MAJOR')
          .map((c) => ({
            label: c.itemLabel,
            level: (c.status === 'MAJOR' ? 'Major' : 'Minor') as 'Major' | 'Minor',
            description: c.note || '',
            photoUrls: allMedia.filter((mm) => mm.checkItemId === c.id).map((mm) => mm.path),
          })),
      }))
      const identityData = (updated as { identityData?: Record<string, unknown> | null }).identityData
      const legalData = (updated as { legalData?: Record<string, unknown> | null }).legalData
      const buildingData = (updated as { buildingData?: Record<string, unknown> | null }).buildingData
      const systemsData = (updated as { systemsData?: Record<string, unknown> | null }).systemsData
      const extrasData = (updated as { extrasData?: Record<string, unknown> | null }).extrasData
      const toEvetHayir = (v: unknown): string | null =>
        v === true || v === 'E' ? 'Evet' : v === false || v === 'H' ? 'Hayır' : null
      const legalSafe: Record<string, string | null> = {}
      if (legalData && typeof legalData === 'object') {
        legalSafe.tapuType = (legalData.tapuType as string)?.trim() || null
        legalSafe.hasIpotek = toEvetHayir(legalData.hasIpotek)
        legalSafe.hasHaciz = toEvetHayir(legalData.hasHaciz)
        legalSafe.hasIntifa = toEvetHayir(legalData.hasIntifa)
        legalSafe.aileKonutuSerhiVar = toEvetHayir(legalData.aileKonutuSerhiVar)
        legalSafe.belediyeBorcuVar = toEvetHayir(legalData.belediyeBorcuVar)
        legalSafe.aidatBorcuVar = toEvetHayir(legalData.aidatBorcuVar)
      }
      const details = {
        addressVerified: (updated as { addressVerified?: boolean | null }).addressVerified ?? null,
        tapuType: legalSafe.tapuType ?? null,
        legal: Object.keys(legalSafe).length ? legalSafe : undefined,
        building: buildingData && typeof buildingData === 'object' ? buildingData : undefined,
        systems: systemsData && typeof systemsData === 'object' ? systemsData : undefined,
        extras: extrasData && typeof extrasData === 'object' ? extrasData : undefined,
      }
      const locLat = (updated as { locationLat?: number | null }).locationLat
      const locLng = (updated as { locationLng?: number | null }).locationLng
      const prop = updated as { property?: { latitude?: number | null; longitude?: number | null } }
      const payload = buildPublicReportPayload({
        propertyTitle: (updated as { property?: { title?: string } }).property?.title ?? '',
        neighborhood: (updated as { property?: { neighborhood?: string | null } }).property?.neighborhood ?? null,
        district: (updated as { property?: { district?: string | null } }).property?.district ?? null,
        city: (updated as { property?: { city?: string | null } }).property?.city ?? null,
        riskLevel: updated.riskLevel,
        riskScore: updated.riskScore,
        totalIssuesCount: updated.totalIssuesCount,
        hasDebtOrLien: updated.debtFlag || updated.lienFlag,
        hasDocuments: (updated as { media?: unknown[] }).media?.length ? true : false,
        rooms: roomsForReport,
        generalAssessment: (resultData.generalAssessment as string) ?? null,
        suitableForSale: (resultData.suitableForSale as boolean) ?? null,
        estimatedCostRange: (resultData.estimatedCostRange as string) ?? null,
        generatedAt: new Date().toISOString(),
        details,
        locationLat: locLat ?? prop.property?.latitude ?? null,
        locationLng: locLng ?? prop.property?.longitude ?? null,
        mediaByCategory: Object.keys(mediaByCategory).length ? mediaByCategory : undefined,
      })
      await prisma.inspectionPublicReport.upsert({
        where: { inspectionId: id },
        create: {
          inspectionId: id,
          publicSlug: slug,
          jsonPayload: payload as object,
          visibilityRules: {},
        },
        update: { jsonPayload: payload as object, generatedAt: new Date() },
      })
      const withReport = await prisma.fieldInspection.findUnique({
        where: { id },
        include: includeFull,
      })
      return NextResponse.json({ success: true, record: withReport, publicSlug: slug })
    }

    if (action === 'reject') {
      if (inspection.status !== 'COMPLETED') {
        return NextResponse.json({ error: 'Sadece COMPLETED durumunda reddedilebilir' }, { status: 400 })
      }
      const note = body.note as string | undefined
      const updated = await prisma.fieldInspection.update({
        where: { id },
        data: {
          status: 'REJECTED',
          resultData: (note
            ? { ...((inspection.resultData as object) ?? {}), rejectNote: note }
            : inspection.resultData) as object,
        },
        include: includeFull,
      })
      return NextResponse.json({ success: true, record: updated })
    }

    if (action === 'set_needs_info') {
      const updated = await prisma.fieldInspection.update({
        where: { id },
        data: { status: 'NEEDS_INFO' },
        include: includeFull,
      })
      return NextResponse.json({ success: true, record: updated })
    }

    // Draft / generic update
    const {
      identityData,
      legalData,
      buildingData,
      systemsData,
      extrasData,
      resultData,
      locationLat,
      locationLng,
      addressVerified,
      assignedTo,
      requestedBy,
    } = body

    const data: Record<string, unknown> = { updatedAt: new Date() }
    if (identityData !== undefined) data.identityData = identityData
    if (legalData !== undefined) {
      data.legalData = legalData
      const alerts = buildDebtLienAlerts(legalData as Record<string, unknown>)
      await prisma.inspectionAlert.deleteMany({ where: { inspectionId: id } })
      if (alerts.length) {
        await prisma.inspectionAlert.createMany({
          data: alerts.map((a) => ({
            inspectionId: id,
            type: a.type,
            severity: a.severity,
            message: a.message,
          })),
        })
      }
      data.debtFlag = alerts.some((a) => a.type === 'DEBT')
      data.lienFlag = alerts.some((a) => a.type === 'LIEN')
      data.legalFlag = alerts.some((a) => a.type === 'LEGAL')
      data.requiresExtraApproval = alerts.length > 0
    }
    if (buildingData !== undefined) data.buildingData = buildingData
    if (systemsData !== undefined) data.systemsData = systemsData
    if (extrasData !== undefined) data.extrasData = extrasData
    if (resultData !== undefined) data.resultData = resultData
    if (locationLat !== undefined) data.locationLat = locationLat == null ? null : Number(locationLat)
    if (locationLng !== undefined) data.locationLng = locationLng == null ? null : Number(locationLng)
    if (addressVerified !== undefined) data.addressVerified = addressVerified
    if (assignedTo !== undefined) data.assignedTo = assignedTo
    if (requestedBy !== undefined) data.requestedBy = requestedBy

    if (legalData && (inspection.status === 'IN_PROGRESS' || inspection.status === 'NEEDS_INFO')) {
      const items = await prisma.inspectionCheckItem.findMany({ where: { inspectionId: id } })
      const { minor, major } = countIssuesFromCheckItems(items)
      const legal = getLegalFlags(legalData as Record<string, unknown>)
      const { score, level } = calculateRiskScore({
        minorCount: minor,
        majorCount: major,
        debtAidatBelediye: legal.debtAidatBelediye,
        hasIpotek: legal.hasIpotek,
        hasHacizOrAileSerhi: legal.hasHacizOrAileSerhi,
      })
      data.riskScore = score
      data.riskLevel = level
      data.totalIssuesCount = minor + major
    }

    const updated = await prisma.fieldInspection.update({
      where: { id },
      data: data as never,
      include: includeFull,
    })
    return NextResponse.json({ success: true, record: updated })
  } catch (error) {
    console.error('Field inspection PATCH error:', error)
    return NextResponse.json({ error: 'Güncellenemedi' }, { status: 500 })
  }
}
