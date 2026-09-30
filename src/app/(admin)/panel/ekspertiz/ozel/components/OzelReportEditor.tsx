'use client'

import { useSession } from 'next-auth/react'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Button, Card, Col, Collapse, Dropdown, Form, ProgressBar, Row, Spinner } from 'react-bootstrap'
import { toast } from 'react-toastify'
import {
  REPORT_SECTIONS,
  SPK_EXPERT_OPINIONS,
  SPK_PROPERTY_NATURES,
  DOCUMENT_TYPES,
  calcReportCompletion,
  createEmptyComparable,
  createEmptyReportData,
  mergeReportData,
  type DocumentType,
  type ReportSectionId,
  type SpkValuationReportData,
} from '@/lib/spk-valuation-report'

import CustomerPickerModal, { customerDisplayLabel, type CustomerOption } from './CustomerPickerModal'
import {
  SPK_STATUS_LABELS,
  SPK_WORKFLOW_STATUSES,
  confirmDeleteReport,
  normalizeWorkflowStatus,
} from './ozel-valuation-helpers'
import type { SpkWorkflowStatus } from '@/lib/spk-valuation-status'
import { TrMoneyInput } from './TrMoneyInput'
import { DocumentFileList, EmsalPhotoPreviewGrid, type EditorDocRow } from './DocumentFileList'
import type { SpkComparableRow } from '@/lib/spk-valuation-report'
import { amountToTurkishLiraText } from '@/lib/tr-number-words'

const STATUS_LABELS = SPK_STATUS_LABELS

const PARCEL_SALES_DENSITY_OPTIONS = ['Yoğun', 'Orta', 'Durgun', 'Bilinmiyor']

type DocRow = EditorDocRow

type Props = {
  reportId: string | null
  users: { id: string; firstName: string | null; lastName: string | null; email: string }[]
  onBack: () => void
  onSaved: (id: string) => void
  onDeleted?: () => void
}

function customerLabel(c: { adSoyad: string | null; firmaAdi: string | null }) {
  return [c.firmaAdi, c.adSoyad].filter(Boolean).join(' / ') || '—'
}

function ListEditor({ items, onChange, placeholder }: { items: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  return (
    <div>
      {items.map((item, i) => (
        <div key={i} className="d-flex gap-1 mb-1">
          <Form.Control size="sm" value={item} placeholder={placeholder} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
          <Button size="sm" variant="outline-danger" onClick={() => onChange(items.filter((_, j) => j !== i))}>×</Button>
        </div>
      ))}
      <Button size="sm" variant="outline-secondary" onClick={() => onChange([...items, ''])}>+ Ekle</Button>
    </div>
  )
}

function computeDocumentReorder(
  docs: EditorDocRow[],
  documentId: string,
  direction: 'up' | 'down'
): { next: EditorDocRow[]; documentType: string; orderedIds: string[] } | null {
  const doc = docs.find((d) => d.id === documentId)
  if (!doc) return null
  const siblings = docs
    .filter((d) => d.documentType === doc.documentType)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
  const idx = siblings.findIndex((d) => d.id === documentId)
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1
  if (swapIdx < 0 || swapIdx >= siblings.length) return null

  const reordered = [...siblings]
  const [moved] = reordered.splice(idx, 1)
  reordered.splice(swapIdx, 0, moved)
  const orderMap = new Map(reordered.map((d, i) => [d.id, i]))
  const next = docs.map((d) => {
    if (d.documentType !== doc.documentType) return d
    const nextOrder = orderMap.get(d.id)
    return nextOrder !== undefined ? { ...d, sortOrder: nextOrder } : d
  })
  return {
    next,
    documentType: doc.documentType,
    orderedIds: reordered.map((d) => d.id),
  }
}

export default function OzelReportEditor({ reportId, users, onBack, onSaved, onDeleted }: Props) {
  const { data: session } = useSession()
  const canManageOffice = ['admin', 'superadmin', 'broker'].includes((session?.user?.role || '').toLowerCase())
  const [loading, setLoading] = useState(!!reportId)
  const [saving, setSaving] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  const [showCustomerPicker, setShowCustomerPicker] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption | null>(null)
  const [activeSection, setActiveSection] = useState<ReportSectionId>('summary')
  const [reportData, setReportData] = useState<SpkValuationReportData>(createEmptyReportData())
  const [documents, setDocuments] = useState<DocRow[]>([])
  const documentsRef = useRef(documents)
  documentsRef.current = documents
  const [meta, setMeta] = useState({
    customerId: '',
    requestedByType: 'CUSTOMER' as const,
    status: 'DRAFT',
    reportNo: '',
    reportDate: '',
    requestDate: '',
    scheduledDate: '',
    inspectionDate: '',
    unitLabel: '',
    propertyNature: 'ARSA',
    assignedUserId: '',
    deadline: '',
    priority: 'normal',
  })
  const [showMoreUploads, setShowMoreUploads] = useState(false)

  const attachmentDocuments = useMemo(
    () => documents.filter((d) => d.documentType !== 'PDF_REPORT'),
    [documents]
  )

  const uploadDocTypes = useMemo(
    () => DOCUMENT_TYPES.filter((d) => !['PDF_REPORT', 'EMSAL_PHOTO'].includes(d.value)),
    []
  )

  const primaryUploadTypes = useMemo(
    () => uploadDocTypes.filter((d) => ['PHOTO', 'COVER_PHOTO', 'INSPECTION_SELFIE'].includes(d.value)),
    [uploadDocTypes]
  )

  const secondaryUploadTypes = useMemo(
    () => uploadDocTypes.filter((d) => !['PHOTO', 'COVER_PHOTO', 'INSPECTION_SELFIE'].includes(d.value)),
    [uploadDocTypes]
  )

  const completion = useMemo(() => calcReportCompletion(reportData), [reportData])
  const activeSectionIndex = REPORT_SECTIONS.findIndex((s) => s.id === activeSection)
  const hasPrevSection = activeSectionIndex > 0
  const hasNextSection = activeSectionIndex < REPORT_SECTIONS.length - 1
  const setR = useCallback((patch: Partial<SpkValuationReportData>) => setReportData((p) => ({ ...p, ...patch })), [])
  const setSummary = (patch: Partial<SpkValuationReportData['summary']>) => setReportData((p) => ({ ...p, summary: { ...p.summary, ...patch } }))

  const patchComparableRow = useCallback((index: number, patch: Partial<SpkComparableRow>) => {
    setReportData((prev) => ({
      ...prev,
      comparables: {
        ...prev.comparables,
        rows: prev.comparables.rows.map((row, j) => {
          if (j !== index) return row
          const next = { ...row, ...patch }
          const price = next.negotiatedPrice ?? next.salePrice
          if (price != null && next.areaSqm != null && next.areaSqm > 0) {
            const unit = Number((price / next.areaSqm).toFixed(2))
            next.unitPriceTl = unit
            next.unitPriceUsd = unit
          }
          return next
        }),
      },
    }))
  }, [])

  useEffect(() => {
    const unitPrice = reportData.summary.marketValue.unitPrice
    const area = reportData.summary.marketValue.areaSqm
    if (unitPrice == null || area == null || Number.isNaN(unitPrice) || Number.isNaN(area)) return
    const total = Number((unitPrice * area).toFixed(2))
    const totalWritten = amountToTurkishLiraText(total)
    setReportData((prev) => {
      if (prev.summary.marketValue.total === total && prev.summary.marketValue.totalWritten === totalWritten) return prev
      return {
        ...prev,
        summary: {
          ...prev.summary,
          marketValue: {
            ...prev.summary.marketValue,
            unit: 'TL/m²',
            total,
            totalWritten,
          },
        },
      }
    })
  }, [reportData.summary.marketValue.unitPrice, reportData.summary.marketValue.areaSqm, reportData.summary.marketValue.unit])

  useEffect(() => {
    const urgentUnitPrice = reportData.summary.urgentSaleValue.unitPrice
    const area = reportData.summary.marketValue.areaSqm
    if (urgentUnitPrice == null || area == null || Number.isNaN(urgentUnitPrice) || Number.isNaN(area)) return
    const total = Number((urgentUnitPrice * area).toFixed(2))
    const unit = 'TL/m²'
    const totalWritten = amountToTurkishLiraText(total)
    setReportData((prev) => {
      const nextUrgent = {
        ...prev.summary.urgentSaleValue,
        unit,
        areaSqm: area,
        total,
        totalWritten,
      }
      if (
        prev.summary.urgentSaleValue.total === nextUrgent.total &&
        prev.summary.urgentSaleValue.totalWritten === nextUrgent.totalWritten &&
        prev.summary.urgentSaleValue.areaSqm === nextUrgent.areaSqm &&
        prev.summary.urgentSaleValue.unit === nextUrgent.unit
      ) return prev
      return {
        ...prev,
        summary: {
          ...prev.summary,
          urgentSaleValue: nextUrgent,
        },
      }
    })
  }, [
    reportData.summary.urgentSaleValue.unitPrice,
    reportData.summary.marketValue.areaSqm,
  ])

  // Adres alanları arasında tekrar yazmayı azaltmak için boş alanları otomatik doldur.
  useEffect(() => {
    setReportData((prev) => {
      const summaryAddress = prev.summary.address
      const nextProperty = { ...prev.property }
      const nextTapu = { ...prev.tapu }
      const nextSummaryAddress = { ...summaryAddress }

      const city = summaryAddress.city || prev.property.city || prev.tapu.city
      const district = summaryAddress.district || prev.property.district || prev.tapu.district
      const neighborhood = summaryAddress.neighborhood || prev.property.neighborhood
      const blockNo = prev.tapu.blockNo || prev.property.blockNo
      const parcelNo = prev.tapu.parcelNo || prev.property.parcelNo

      if (!nextSummaryAddress.city && city) nextSummaryAddress.city = city
      if (!nextSummaryAddress.district && district) nextSummaryAddress.district = district
      if (!nextSummaryAddress.neighborhood && neighborhood) nextSummaryAddress.neighborhood = neighborhood

      if (!nextProperty.city && city) nextProperty.city = city
      if (!nextProperty.district && district) nextProperty.district = district
      if (!nextProperty.neighborhood && neighborhood) nextProperty.neighborhood = neighborhood
      if (!nextProperty.blockNo && blockNo) nextProperty.blockNo = blockNo
      if (!nextProperty.parcelNo && parcelNo) nextProperty.parcelNo = parcelNo

      if (!nextTapu.city && city) nextTapu.city = city
      if (!nextTapu.district && district) nextTapu.district = district
      if (!nextTapu.blockNo && blockNo) nextTapu.blockNo = blockNo
      if (!nextTapu.parcelNo && parcelNo) nextTapu.parcelNo = parcelNo

      const changed =
        nextSummaryAddress.city !== summaryAddress.city ||
        nextSummaryAddress.district !== summaryAddress.district ||
        nextSummaryAddress.neighborhood !== summaryAddress.neighborhood ||
        nextProperty.city !== prev.property.city ||
        nextProperty.district !== prev.property.district ||
        nextProperty.neighborhood !== prev.property.neighborhood ||
        nextProperty.blockNo !== prev.property.blockNo ||
        nextProperty.parcelNo !== prev.property.parcelNo ||
        nextTapu.city !== prev.tapu.city ||
        nextTapu.district !== prev.tapu.district ||
        nextTapu.blockNo !== prev.tapu.blockNo ||
        nextTapu.parcelNo !== prev.tapu.parcelNo

      if (!changed) return prev

      return {
        ...prev,
        summary: { ...prev.summary, address: nextSummaryAddress },
        property: nextProperty,
        tapu: nextTapu,
      }
    })
  }, [reportData.summary.address, reportData.property, reportData.tapu])

  const loadDocs = (id: string) => {
    fetch(`/api/ekspertiz/private-valuations/${id}/documents`)
      .then((r) => r.json())
      .then((d) => setDocuments(Array.isArray(d) ? d : []))
      .catch(() => setDocuments([]))
  }

  useEffect(() => {
    if (!reportId) {
      const today = new Date().toISOString().slice(0, 10)
      setMeta((m) => ({ ...m, requestDate: today, reportDate: today }))
      setReportData(createEmptyReportData())
      setLoading(false)
      return
    }
    setLoading(true)
    fetch(`/api/ekspertiz/private-valuations/${reportId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setMeta({
          customerId: d.customerId ?? '',
          requestedByType: 'CUSTOMER',
          status: d.status ?? 'DRAFT',
          reportNo: d.reportNo ?? '',
          reportDate: d.reportDate ? new Date(d.reportDate).toISOString().slice(0, 10) : '',
          requestDate: d.requestDate ? new Date(d.requestDate).toISOString().slice(0, 10) : '',
          scheduledDate: d.scheduledDate ? new Date(d.scheduledDate).toISOString().slice(0, 10) : '',
          inspectionDate: d.inspectionDate ? new Date(d.inspectionDate).toISOString().slice(0, 10) : '',
          unitLabel: d.unitLabel ?? '',
          propertyNature: d.propertyNature ?? 'ARSA',
          assignedUserId: d.assignedUserId ?? '',
          deadline: d.deadline ? new Date(d.deadline).toISOString().slice(0, 10) : '',
          priority: d.priority ?? 'normal',
        })
        const merged = mergeReportData(d.reportData)
        if (!merged.property.title?.trim() && d.propertyLabel) {
          merged.property.title = d.propertyLabel
        }
        setReportData(merged)
        if (d.customer) setSelectedCustomer(d.customer)
        loadDocs(reportId)
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false))
  }, [reportId])

  const buildPayload = () => ({
    ...meta,
    propertyId: null,
    propertyLabel: reportData.property.title.trim() || undefined,
    requestedByType: 'CUSTOMER',
    reportData,
    propertyNature: meta.propertyNature,
    reportDate: meta.reportDate || undefined,
    requestDate: meta.requestDate || undefined,
    scheduledDate: meta.scheduledDate || undefined,
    inspectionDate: meta.inspectionDate || undefined,
    deadline: meta.deadline || undefined,
    assignedUserId: meta.assignedUserId || undefined,
    customerId: meta.customerId || undefined,
    reportNo: meta.reportNo || undefined,
    unitLabel: meta.unitLabel || undefined,
    valuationAmount: reportData.summary.marketValue.total,
    valuationCurrency: 'TRY',
    region: reportData.summary.address.neighborhood || reportData.summary.address.district,
    preparedBy: reportData.valuation.expertName,
    valuationReason: reportData.valuation.expertOpinionText,
  })

  const save = async (asDraft = true) => {
    if (!reportData.property.title.trim()) { toast.warning('Taşınmaz tanımı zorunludur.'); return null }
    if (!meta.customerId) { toast.warning('Müşteri seçiniz.'); return null }
    if (!meta.requestDate) { toast.warning('Talep tarihi zorunludur.'); return null }
    setSaving(true)
    try {
      const payload = { ...buildPayload(), status: asDraft ? 'DRAFT' : meta.status }
      const url = reportId ? `/api/ekspertiz/private-valuations/${reportId}` : '/api/ekspertiz/private-valuations'
      const method = reportId ? 'PATCH' : 'POST'
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      toast.success(asDraft ? 'Taslak kaydedildi.' : 'Rapor kaydedildi.')
      onSaved(d.id ?? reportId!)
      return d.id ?? reportId
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kayıt hatası')
      return null
    } finally {
      setSaving(false)
    }
  }

  const generatePdf = async () => {
    setGenerating(true)
    let id = reportId
    try {
      if (!id) {
        id = await save(true)
        if (!id) return
      } else {
        await save(true)
      }
      toast.info('PDF hazırlanıyor, lütfen bekleyin…', { autoClose: 4000 })
      const res = await fetch(`/api/ekspertiz/private-valuations/${id}/generate-pdf`, { method: 'POST' })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || d.error) throw new Error(d.error || 'PDF oluşturulamadı')

      const downloadUrl = `${d.downloadUrl}?attachment=1`
      const dlRes = await fetch(downloadUrl)
      if (!dlRes.ok) {
        const err = await dlRes.json().catch(() => ({}))
        throw new Error(err.error || 'PDF dosyası indirilemedi')
      }
      const contentType = dlRes.headers.get('Content-Type') || ''
      if (!contentType.includes('pdf') && !contentType.includes('octet-stream')) {
        throw new Error('Sunucu geçerli bir PDF döndürmedi')
      }
      const blob = await dlRes.blob()
      if (blob.size < 128) throw new Error('PDF dosyası boş veya bozuk')

      const filename = d.originalFileName || 'degerleme-raporu.pdf'
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)

      toast.success(`PDF indirildi (v${d.versionNumber}).`)
      loadDocs(id)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'PDF hatası')
    } finally {
      setGenerating(false)
    }
  }

  const duplicateReport = async () => {
    if (!reportId) return
    if (
      !window.confirm(
        'Tüm form bilgileri ve yüklenen fotoğraf/belgeler eksiksiz kopyalanır. Yeni rapor taslak olarak açılır. Devam edilsin mi?'
      )
    ) {
      return
    }
    const unitAnswer = window.prompt(
      'Birim etiketi (isteğe bağlı — aynı binada farklı daire için, boş bırakabilirsiniz):',
      meta.unitLabel || ''
    )
    const unitLabel = unitAnswer === null ? undefined : unitAnswer.trim()
    setDuplicating(true)
    try {
      await save(true)
      const res = await fetch(`/api/ekspertiz/private-valuations/${reportId}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitLabel, copyDocuments: true }),
      })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      const docMsg = d.documentsCopied > 0 ? ` (${d.documentsCopied} belge/fotoğraf)` : ''
      toast.success(`Rapor kopyalandı${docMsg}.`)
      onSaved(d.id)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kopyalama hatası')
    } finally {
      setDuplicating(false)
    }
  }

  const archiveReport = async () => {
    if (!reportId) return
    if (!window.confirm('Bu rapor arşive taşınacak. Devam edilsin mi?')) return
    try {
      await save(true)
      const res = await fetch(`/api/ekspertiz/private-valuations/${reportId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ARCHIVED' }),
      })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      toast.success('Rapor arşive alındı.')
      onBack()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Arşivleme hatası')
    }
  }

  const restoreReport = async () => {
    if (!reportId) return
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/${reportId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'DRAFT' }),
      })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      setMeta((m) => ({ ...m, status: 'DRAFT' }))
      toast.success('Rapor arşivden çıkarıldı.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Geri yükleme hatası')
    }
  }

  const deleteReport = async () => {
    if (!reportId) return
    const title = reportData.property.title.trim() || 'Rapor'
    if (!confirmDeleteReport(title)) return
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/${reportId}`, { method: 'DELETE' })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      toast.success('Rapor silindi.')
      if (onDeleted) onDeleted()
      else onBack()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Silme hatası')
    }
  }

  const uploadFile = async (
    file: File,
    documentType: DocumentType,
    opts?: { caption?: string; emsalIndex?: number; silent?: boolean }
  ) => {
    let id = reportId
    if (!id) {
      id = await save(true)
      if (!id) return
    }
    const fd = new FormData()
    fd.append('file', file)
    fd.append('documentType', documentType)
    if (opts?.caption) fd.append('caption', opts.caption)
    if (opts?.emsalIndex != null) fd.append('emsalIndex', String(opts.emsalIndex))
    const res = await fetch(`/api/ekspertiz/private-valuations/${id}/documents`, { method: 'POST', body: fd })
    const d = await res.json()
    if (d.error) throw new Error(d.error)
    if (!opts?.silent) toast.success('Dosya yüklendi.')
    loadDocs(id)
    if (!reportId) onSaved(id)
  }

  const uploadFiles = async (files: File[], documentType: DocumentType) => {
    if (!files.length) return
    if (files.length === 1) {
      await uploadFile(files[0], documentType)
      return
    }
    for (let i = 0; i < files.length; i += 1) {
      await uploadFile(files[i], documentType, { silent: true })
    }
    toast.success(`${files.length} dosya yüklendi.`)
  }

  const saveDocumentCaption = useCallback(async (documentId: string, caption: string) => {
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/documents/${documentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption }),
      })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      setDocuments((prev) => prev.map((doc) => (doc.id === documentId ? { ...doc, caption: d.caption } : doc)))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Açıklama kaydedilemedi')
    }
  }, [])

  const deleteDocument = useCallback(async (documentId: string) => {
    if (!window.confirm('Bu dosyayı silmek istediğinize emin misiniz?')) return
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/documents/${documentId}`, { method: 'DELETE' })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      toast.success('Dosya silindi.')
      setDocuments((prev) => prev.filter((doc) => doc.id !== documentId))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Silme hatası')
    }
  }, [])

  const moveDocument = useCallback(async (documentId: string, direction: 'up' | 'down') => {
    if (!reportId) {
      toast.error('Sırayı kaydetmek için önce raporu kaydedin')
      return
    }

    const result = computeDocumentReorder(documentsRef.current, documentId, direction)
    if (!result) return

    setDocuments(result.next)

    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/${reportId}/documents/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentType: result.documentType,
          orderedIds: result.orderedIds,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error || 'Sıra kaydedilemedi')
      documentsRef.current = result.next
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Sıra kaydedilemedi')
      loadDocs(reportId)
    }
  }, [reportId])

  const changeStatus = async (status: SpkWorkflowStatus) => {
    if (!reportId) {
      setMeta((m) => ({ ...m, status }))
      return
    }
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/${reportId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      setMeta((m) => ({ ...m, status }))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Durum güncellenemedi')
    }
  }

  const goPrevSection = () => {
    if (!hasPrevSection) return
    setActiveSection(REPORT_SECTIONS[activeSectionIndex - 1].id)
  }

  const goNextSection = () => {
    if (!hasNextSection) return
    setActiveSection(REPORT_SECTIONS[activeSectionIndex + 1].id)
  }

  if (loading) return <div className="text-center py-5"><Spinner animation="border" size="sm" /> <span className="ms-2 text-muted">Rapor yükleniyor...</span></div>

  return (
    <div className="ozel-report-editor">
      <Card className="mb-3">
        <Card.Body className="py-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div>
              <Button variant="link" className="p-0 text-decoration-none mb-1" onClick={onBack}>← Listeye dön</Button>
              <h5 className="mb-0">{reportId ? 'SPK Değerleme Raporu Düzenle' : 'Yeni Değerleme Raporu'}</h5>
              <div className="d-flex align-items-center gap-2 mt-1 flex-wrap">
                {meta.status === 'ARCHIVED' ? (
                  <Badge bg="dark">{STATUS_LABELS[meta.status]}</Badge>
                ) : (
                  <Form.Select
                    size="sm"
                    style={{ width: 'auto', minWidth: 140 }}
                    value={normalizeWorkflowStatus(meta.status)}
                    onChange={(e) => changeStatus(e.target.value as SpkWorkflowStatus)}
                  >
                    {SPK_WORKFLOW_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Form.Select>
                )}
                {meta.unitLabel && <Badge bg="info">Birim: {meta.unitLabel}</Badge>}
                <span className="small text-muted">Tamamlanma %{completion}</span>
              </div>
            </div>
            <div className="d-flex flex-wrap gap-2">
              {reportId && (
                <Dropdown align="end">
                  <Dropdown.Toggle size="sm" variant="outline-secondary" disabled={saving || duplicating || generating}>
                    İşlemler
                  </Dropdown.Toggle>
                  <Dropdown.Menu>
                    <Dropdown.Item onClick={duplicateReport} disabled={duplicating || meta.status === 'ARCHIVED'}>
                      Kopyala
                    </Dropdown.Item>
                    {meta.status !== 'ARCHIVED' && <Dropdown.Item onClick={archiveReport}>Arşive al</Dropdown.Item>}
                    {meta.status === 'ARCHIVED' && <Dropdown.Item onClick={restoreReport}>Arşivden çıkar</Dropdown.Item>}
                    <Dropdown.Divider />
                    <Dropdown.Item className="text-danger" onClick={deleteReport}>
                      Sil…
                    </Dropdown.Item>
                  </Dropdown.Menu>
                </Dropdown>
              )}
              <Button variant="outline-secondary" disabled={saving || generating} onClick={() => save(true)}>
                {saving ? 'Kaydediliyor...' : 'Taslak Kaydet'}
              </Button>
              <Button variant="primary" disabled={saving || generating} onClick={() => save(false)}>
                Kaydet
              </Button>
              <Button variant="success" disabled={generating || saving} onClick={generatePdf}>
                {generating ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-1" />
                    PDF hazırlanıyor…
                  </>
                ) : (
                  'PDF Oluştur'
                )}
              </Button>
            </div>
          </div>
          <ProgressBar now={completion} className="mt-3" style={{ height: 6 }} variant={completion >= 80 ? 'success' : completion >= 40 ? 'info' : 'warning'} />
        </Card.Body>
      </Card>

      <Row className="g-3">
        <Col lg={3}>
          <Card
            className="position-sticky align-self-start"
            style={{ top: 88, zIndex: 5, maxHeight: 'calc(100vh - 100px)', overflowY: 'auto' }}
          >
            <Card.Header className="bg-transparent fw-semibold border-bottom">Rapor Bölümleri</Card.Header>
            <div className="p-2 d-flex flex-column gap-1">
              {REPORT_SECTIONS.map((s) => (
                <Button
                  key={s.id}
                  size="sm"
                  variant={activeSection === s.id ? 'primary' : 'outline-secondary'}
                  className="text-start"
                  onClick={() => setActiveSection(s.id)}
                >
                  {s.short}
                </Button>
              ))}
            </div>
          </Card>
        </Col>

        <Col lg={9}>
          {activeSection === 'cover' && (
          <Card className="mb-3">
            <Card.Header className="bg-transparent fw-semibold border-bottom">Mülk &amp; Müşteri</Card.Header>
            <Card.Body>
              <Row className="g-2">
                <Col xs={12}>
                  <Form.Label className="small">Taşınmaz tanımı</Form.Label>
                  <Form.Control
                    value={reportData.property.title}
                    placeholder="Örn: 305 Ada 6 Parsel — Seydişehir / Konya"
                    onChange={(e) => setR({
                      property: { ...reportData.property, title: e.target.value },
                      cover: { ...reportData.cover, clientTitle: e.target.value },
                    })}
                  />
                  <Form.Text className="text-muted">CRM portföyünden bağımsız; değerleme raporuna özel tanım.</Form.Text>
                </Col>
                <Col md={3}>
                  <Form.Label className="small">Ada</Form.Label>
                  <Form.Control value={reportData.property.blockNo} onChange={(e) => setR({ property: { ...reportData.property, blockNo: e.target.value }, tapu: { ...reportData.tapu, blockNo: e.target.value } })} />
                </Col>
                <Col md={3}>
                  <Form.Label className="small">Parsel</Form.Label>
                  <Form.Control value={reportData.property.parcelNo} onChange={(e) => setR({ property: { ...reportData.property, parcelNo: e.target.value }, tapu: { ...reportData.tapu, parcelNo: e.target.value } })} />
                </Col>
                <Col md={2}>
                  <Form.Label className="small">İl</Form.Label>
                  <Form.Control value={reportData.property.city} onChange={(e) => setR({ property: { ...reportData.property, city: e.target.value }, summary: { ...reportData.summary, address: { ...reportData.summary.address, city: e.target.value } }, tapu: { ...reportData.tapu, city: e.target.value } })} />
                </Col>
                <Col md={2}>
                  <Form.Label className="small">İlçe</Form.Label>
                  <Form.Control value={reportData.property.district} onChange={(e) => setR({ property: { ...reportData.property, district: e.target.value }, summary: { ...reportData.summary, address: { ...reportData.summary.address, district: e.target.value } }, tapu: { ...reportData.tapu, district: e.target.value } })} />
                </Col>
                <Col md={2}>
                  <Form.Label className="small">Mahalle</Form.Label>
                  <Form.Control value={reportData.property.neighborhood} onChange={(e) => setR({ property: { ...reportData.property, neighborhood: e.target.value }, summary: { ...reportData.summary, address: { ...reportData.summary.address, neighborhood: e.target.value } } })} />
                </Col>
                <Col md={6}>
                  <Form.Label className="small">Müşteri</Form.Label>
                  <div className="d-flex gap-2">
                    <Form.Control readOnly value={selectedCustomer ? customerDisplayLabel(selectedCustomer) : ''} placeholder="Müşteri seçin..." />
                    <Button variant="outline-primary" onClick={() => setShowCustomerPicker(true)}>Seç</Button>
                    {selectedCustomer && (
                      <Button variant="outline-secondary" onClick={() => { setSelectedCustomer(null); setMeta((m) => ({ ...m, customerId: '' })); setSummary({ customerName: '' }) }}>×</Button>
                    )}
                  </div>
                </Col>
                <Col md={3}>
                  <Form.Label className="small">Kat / Daire / Birim</Form.Label>
                  <Form.Control value={meta.unitLabel} placeholder="Örn: 3. Kat Daire 5" onChange={(e) => setMeta((m) => ({ ...m, unitLabel: e.target.value }))} />
                </Col>
                <Col md={3}>
                  <Form.Label className="small">Nitelik</Form.Label>
                  <Form.Select value={meta.propertyNature} onChange={(e) => { setMeta((m) => ({ ...m, propertyNature: e.target.value })); setR({ cover: { ...reportData.cover, propertyNatureLabel: e.target.value } }) }}>
                    {SPK_PROPERTY_NATURES.map((n) => <option key={n} value={n}>{n}</option>)}
                  </Form.Select>
                </Col>
                <Col md={3}>
                  <Form.Label className="small">Rapor No</Form.Label>
                  <Form.Control value={meta.reportNo} onChange={(e) => setMeta((m) => ({ ...m, reportNo: e.target.value }))} />
                </Col>
                <Col md={3}>
                  <Form.Label className="small">Sorumlu uzman</Form.Label>
                  <Form.Select disabled={!canManageOffice} value={meta.assignedUserId} onChange={(e) => setMeta((m) => ({ ...m, assignedUserId: e.target.value }))}>
                    <option value="">Seçiniz</option>
                    {users.map((u) => <option key={u.id} value={u.id}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}</option>)}
                  </Form.Select>
                </Col>
                <Col md={3}><Form.Label className="small">Talep tarihi</Form.Label><Form.Control type="date" value={meta.requestDate} onChange={(e) => { setMeta((m) => ({ ...m, requestDate: e.target.value })); setSummary({ requestDate: e.target.value }) }} /></Col>
                <Col md={3}><Form.Label className="small">Rapor tarihi</Form.Label><Form.Control type="date" value={meta.reportDate} onChange={(e) => { setMeta((m) => ({ ...m, reportDate: e.target.value })); setSummary({ reportDate: e.target.value }) }} /></Col>
                <Col md={3}><Form.Label className="small">Planlanan inceleme</Form.Label><Form.Control type="date" value={meta.scheduledDate} onChange={(e) => setMeta((m) => ({ ...m, scheduledDate: e.target.value }))} /></Col>
                <Col md={3}><Form.Label className="small">Yerinde inceleme</Form.Label><Form.Control type="date" value={meta.inspectionDate} onChange={(e) => setMeta((m) => ({ ...m, inspectionDate: e.target.value }))} /></Col>
              </Row>
            </Card.Body>
          </Card>
          )}

          <Card>
            <Card.Header className="bg-transparent fw-semibold border-bottom">{REPORT_SECTIONS.find((s) => s.id === activeSection)?.title}</Card.Header>
            <Card.Body>
              <div className="d-flex d-lg-none justify-content-between gap-2 mb-3">
                <Button size="sm" variant="outline-secondary" onClick={goPrevSection} disabled={!hasPrevSection}>
                  ← Geri
                </Button>
                <Button size="sm" variant="primary" onClick={goNextSection} disabled={!hasNextSection}>
                  İleri →
                </Button>
              </div>
              {activeSection === 'cover' && (
                <Row className="g-2">
                  <Col md={6}><Form.Label>Kapak müşteri ünvanı</Form.Label><Form.Control value={reportData.cover.clientTitle} onChange={(e) => setR({ cover: { ...reportData.cover, clientTitle: e.target.value } })} /></Col>
                  <Col md={6}><Form.Label>Konum etiketi</Form.Label><Form.Control value={reportData.cover.locationLabel} placeholder="SEYDİŞEHİR / KONYA" onChange={(e) => setR({ cover: { ...reportData.cover, locationLabel: e.target.value } })} /></Col>
                </Row>
              )}

              {activeSection === 'summary' && (
                <Row className="g-2">
                  <Col md={6}><Form.Label>Değerlemeyi talep eden</Form.Label><Form.Control value={reportData.summary.requestedBy} onChange={(e) => setSummary({ requestedBy: e.target.value })} /></Col>
                  <Col md={6}><Form.Label>Müşteri adı</Form.Label><Form.Control value={reportData.summary.customerName} onChange={(e) => setSummary({ customerName: e.target.value })} /></Col>
                  <Col md={6}><Form.Label>Değerleme konusu</Form.Label><Form.Control value={reportData.summary.subjectDescription} placeholder="1 ADET ARSA" onChange={(e) => setSummary({ subjectDescription: e.target.value })} /></Col>
                  <Col md={3}><Form.Label>TCMB kur bilgisi</Form.Label><TrMoneyInput decimals="decimal" value={reportData.summary.tcmbUsdRate} onChange={(v) => setSummary({ tcmbUsdRate: v })} /></Col>
                  <Col md={3}><Form.Label>Kur tarihi</Form.Label><Form.Control type="date" value={reportData.summary.tcmbUsdRateDate} onChange={(e) => setSummary({ tcmbUsdRateDate: e.target.value })} /></Col>
                  <Col xs={12}><hr /><h6>Mevcut Durum Piyasa Değeri</h6></Col>
                  <Col md={3}><TrMoneyInput label="Birim fiyat (TL/m²)" value={reportData.summary.marketValue.unitPrice} onChange={(v) => setSummary({ marketValue: { ...reportData.summary.marketValue, unitPrice: v } })} /></Col>
                  <Col md={3}><Form.Label>Birim</Form.Label><Form.Control value="TL/m²" readOnly /></Col>
                  <Col md={3}><TrMoneyInput label="Alan m²" decimals="decimal" value={reportData.summary.marketValue.areaSqm} onChange={(v) => setSummary({ marketValue: { ...reportData.summary.marketValue, areaSqm: v } })} /></Col>
                  <Col md={3}><TrMoneyInput label="Toplam (otomatik)" value={reportData.summary.marketValue.total} onChange={() => {}} readOnly /></Col>
                  <Col xs={12}><Form.Label>Yazıyla (otomatik)</Form.Label><Form.Control value={reportData.summary.marketValue.totalWritten} readOnly /></Col>
                  <Col xs={12}><hr /><h6>Acil Satış Piyasa Değeri</h6></Col>
                  <Col md={4}><TrMoneyInput label="Birim fiyat (TL/m²)" value={reportData.summary.urgentSaleValue.unitPrice} onChange={(v) => setSummary({ urgentSaleValue: { ...reportData.summary.urgentSaleValue, unitPrice: v } })} /></Col>
                  <Col md={4}><TrMoneyInput label="Toplam (otomatik)" value={reportData.summary.urgentSaleValue.total} onChange={() => {}} readOnly /></Col>
                  <Col md={4}><Form.Label>Yazıyla (otomatik)</Form.Label><Form.Control value={reportData.summary.urgentSaleValue.totalWritten} readOnly /></Col>
                  <Col xs={12}><Form.Label>Tam adres</Form.Label><Form.Control as="textarea" rows={2} value={reportData.summary.address.full} onChange={(e) => setSummary({ address: { ...reportData.summary.address, full: e.target.value } })} /></Col>
                  <Col md={3}><Form.Label>İl</Form.Label><Form.Control value={reportData.summary.address.city} onChange={(e) => setSummary({ address: { ...reportData.summary.address, city: e.target.value } })} /></Col>
                  <Col md={3}><Form.Label>İlçe</Form.Label><Form.Control value={reportData.summary.address.district} onChange={(e) => setSummary({ address: { ...reportData.summary.address, district: e.target.value } })} /></Col>
                  <Col md={3}><Form.Label>Mahalle</Form.Label><Form.Control value={reportData.summary.address.neighborhood} onChange={(e) => setSummary({ address: { ...reportData.summary.address, neighborhood: e.target.value } })} /></Col>
                  <Col md={3}><Form.Label>Posta kodu</Form.Label><Form.Control value={reportData.summary.address.postalCode} onChange={(e) => setSummary({ address: { ...reportData.summary.address, postalCode: e.target.value } })} /></Col>
                  <Col md={6}><Form.Label>Cadde</Form.Label><Form.Control value={reportData.summary.address.avenue} onChange={(e) => setSummary({ address: { ...reportData.summary.address, avenue: e.target.value } })} /></Col>
                  <Col md={6}><Form.Label>Sokak</Form.Label><Form.Control value={reportData.summary.address.street} onChange={(e) => setSummary({ address: { ...reportData.summary.address, street: e.target.value } })} /></Col>
                  <Col md={6}><Form.Label>Tapudaki nitelik</Form.Label><Form.Control value={reportData.summary.tapuNature} onChange={(e) => setSummary({ tapuNature: e.target.value })} /></Col>
                  <Col md={6}><Form.Label>Mahallindeki nitelik</Form.Label><Form.Control value={reportData.summary.fieldNature} onChange={(e) => setSummary({ fieldNature: e.target.value })} /></Col>
                  <Col md={4}><TrMoneyInput label="Belediye rayiç bedel (TL)" value={reportData.summary.municipalAppraisedValue} onChange={(v) => setSummary({ municipalAppraisedValue: v })} /></Col>
                  <Col md={8}><Form.Label>Belediye borçları</Form.Label><Form.Control value={reportData.summary.municipalDebts} placeholder="Varsa borç tutarı ve açıklama" onChange={(e) => setSummary({ municipalDebts: e.target.value })} /></Col>
                </Row>
              )}

              {activeSection === 'tapu' && (
                <Row className="g-2">
                  {([
                    ['tapuType', 'Tapu türü'], ['city', 'İl'], ['district', 'İlçe'], ['sheetNo', 'Pafta No'],
                    ['blockNo', 'Ada No'], ['parcelNo', 'Parsel No'], ['village', 'Mah./Köy'],
                    ['locationDescription', 'Mevkii'], ['nature', 'Nitelik'], ['journalNo', 'Yevmiye No'],
                    ['volumeNo', 'Cilt No'], ['pageNo', 'Sahife No'], ['addressNo', 'Adres No'],
                    ['energyCertificate', 'Enerji Kimlik Belgesi'], ['ownerName', 'Malik'], ['ownerShare', 'Hisse'],
                  ] as const).map(([key, label]) => (
                    <Col md={4} key={key}>
                      <Form.Label>{label}</Form.Label>
                      <Form.Control value={String(reportData.tapu[key] ?? '')} onChange={(e) => setR({ tapu: { ...reportData.tapu, [key]: e.target.value } })} />
                    </Col>
                  ))}
                  <Col md={4}><TrMoneyInput label="Yüzölçümü m²" decimals="decimal" value={reportData.tapu.areaSqm} onChange={(v) => setR({ tapu: { ...reportData.tapu, areaSqm: v } })} /></Col>
                  <Col md={4}>
                    <Form.Label>Parsel satış yoğunluğu</Form.Label>
                    <Form.Select value={reportData.tapu.parcelSalesDensity} onChange={(e) => setR({ tapu: { ...reportData.tapu, parcelSalesDensity: e.target.value } })}>
                      <option value="">— Seçiniz —</option>
                      {PARCEL_SALES_DENSITY_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </Form.Select>
                    <Form.Text className="text-muted">Parsel sorgu / bölge satış hızı referansı</Form.Text>
                  </Col>
                  <Col md={4}>
                    <Form.Label>İlk kez satışa konu mu?</Form.Label>
                    <Form.Select value={reportData.tapu.firstTimeForSale === null ? '' : reportData.tapu.firstTimeForSale ? 'yes' : 'no'} onChange={(e) => setR({ tapu: { ...reportData.tapu, firstTimeForSale: e.target.value === '' ? null : e.target.value === 'yes' } })}>
                      <option value="">—</option><option value="yes">Evet</option><option value="no">Hayır</option>
                    </Form.Select>
                  </Col>
                  <Col xs={12}><Form.Label>Tapu açıklaması</Form.Label><Form.Control as="textarea" rows={3} value={reportData.tapu.tapuNotes} onChange={(e) => setR({ tapu: { ...reportData.tapu, tapuNotes: e.target.value } })} /></Col>
                </Row>
              )}

              {activeSection === 'takyidat' && (
                <Row className="g-2">
                  <Col md={4}>
                    <Form.Label>Takyidat var mı?</Form.Label>
                    <Form.Select value={reportData.takyidat.hasEncumbrance === null ? '' : reportData.takyidat.hasEncumbrance ? 'yes' : 'no'} onChange={(e) => setR({ takyidat: { ...reportData.takyidat, hasEncumbrance: e.target.value === '' ? null : e.target.value === 'yes' } })}>
                      <option value="">—</option><option value="yes">Var</option><option value="no">Yok</option>
                    </Form.Select>
                  </Col>
                  <Col md={4}>
                    <Form.Label>Takyidat alındı mı?</Form.Label>
                    <Form.Select value={reportData.takyidat.encumbranceObtained === null ? '' : reportData.takyidat.encumbranceObtained ? 'yes' : 'no'} onChange={(e) => setR({ takyidat: { ...reportData.takyidat, encumbranceObtained: e.target.value === '' ? null : e.target.value === 'yes' } })}>
                      <option value="">—</option><option value="yes">Evet</option><option value="no">Hayır</option>
                    </Form.Select>
                  </Col>
                  <Col md={4}><Form.Label>Kaynak</Form.Label><Form.Control value={reportData.takyidat.source} onChange={(e) => setR({ takyidat: { ...reportData.takyidat, source: e.target.value } })} /></Col>
                  <Col xs={12}><Form.Label>Takyidat açıklaması</Form.Label><Form.Control as="textarea" rows={4} value={reportData.takyidat.description} onChange={(e) => setR({ takyidat: { ...reportData.takyidat, description: e.target.value } })} /></Col>
                </Row>
              )}

              {activeSection === 'propertyFeatures' && (
                <>
                  <Form.Label>Ana Gayrimenkul Özellikleri</Form.Label>
                  <Form.Control as="textarea" rows={8} className="mb-3" value={reportData.propertyFeatures.description} onChange={(e) => setR({ propertyFeatures: { ...reportData.propertyFeatures, description: e.target.value } })} />
                  <Row className="g-2 mb-3">
                    <Col md={6}>
                      <Form.Label>Bina cephesi (yön)</Form.Label>
                      <Form.Control value={reportData.propertyFeatures.buildingFacade} placeholder="Örn: Kuzey, Güney-Doğu, Cadde cepheli" onChange={(e) => setR({ propertyFeatures: { ...reportData.propertyFeatures, buildingFacade: e.target.value } })} />
                    </Col>
                  </Row>
                  <Form.Label>Mesafe bilgileri</Form.Label>
                  {reportData.propertyFeatures.distances.map((d, i) => (
                    <Row key={i} className="g-1 mb-1">
                      <Col md={5}><Form.Control size="sm" placeholder="Etiket" value={d.label} onChange={(e) => setR({ propertyFeatures: { ...reportData.propertyFeatures, distances: reportData.propertyFeatures.distances.map((x, j) => j === i ? { ...x, label: e.target.value } : x) } })} /></Col>
                      <Col md={6}><Form.Control size="sm" placeholder="Değer" value={d.value} onChange={(e) => setR({ propertyFeatures: { ...reportData.propertyFeatures, distances: reportData.propertyFeatures.distances.map((x, j) => j === i ? { ...x, value: e.target.value } : x) } })} /></Col>
                      <Col md={1}><Button size="sm" variant="outline-danger" onClick={() => setR({ propertyFeatures: { ...reportData.propertyFeatures, distances: reportData.propertyFeatures.distances.filter((_, j) => j !== i) } })}>×</Button></Col>
                    </Row>
                  ))}
                  <Button size="sm" variant="outline-secondary" onClick={() => setR({ propertyFeatures: { ...reportData.propertyFeatures, distances: [...reportData.propertyFeatures.distances, { label: '', value: '' }] } })}>+ Mesafe ekle</Button>
                </>
              )}

              {activeSection === 'locationEnvironment' && (
                <>
                  <Form.Label>Gayrimenkulun Konumu, Ulasimi ve Cevresel Ozellikleri</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={8}
                    className="mb-3"
                    value={reportData.locationEnvironment.description}
                    onChange={(e) => setR({ locationEnvironment: { ...reportData.locationEnvironment, description: e.target.value } })}
                  />
                  <Row className="g-2">
                    <Col md={6}>
                      <Form.Label>Aynı Cins Boş Gayrimenkul Oranı</Form.Label>
                      <Form.Control value={reportData.locationEnvironment.readinessRate} onChange={(e) => setR({ locationEnvironment: { ...reportData.locationEnvironment, readinessRate: e.target.value } })} />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Yapılaşma ve Yenileme Hızı</Form.Label>
                      <Form.Control value={reportData.locationEnvironment.renewalSpeed} onChange={(e) => setR({ locationEnvironment: { ...reportData.locationEnvironment, renewalSpeed: e.target.value } })} />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Arz Talep</Form.Label>
                      <Form.Control value={reportData.locationEnvironment.supplyDemand} onChange={(e) => setR({ locationEnvironment: { ...reportData.locationEnvironment, supplyDemand: e.target.value } })} />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Bölge Genelinde Satış Hızı</Form.Label>
                      <Form.Control value={reportData.locationEnvironment.regionalSalesSpeed} onChange={(e) => setR({ locationEnvironment: { ...reportData.locationEnvironment, regionalSalesSpeed: e.target.value } })} />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Mülk Değeri Değişimi</Form.Label>
                      <Form.Control value={reportData.locationEnvironment.valueTrend} onChange={(e) => setR({ locationEnvironment: { ...reportData.locationEnvironment, valueTrend: e.target.value } })} />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Bölgede Güvenlik, Asayiş Problemi Var mı?</Form.Label>
                      <Form.Control value={reportData.locationEnvironment.securityIssue} onChange={(e) => setR({ locationEnvironment: { ...reportData.locationEnvironment, securityIssue: e.target.value } })} />
                    </Col>
                  </Row>
                </>
              )}

              {activeSection === 'zoning' && (
                <Row className="g-2">
                  <Col md={4}><Form.Label>İmar lejandı</Form.Label><Form.Control value={reportData.zoning.zoningLegend} onChange={(e) => setR({ zoning: { ...reportData.zoning, zoningLegend: e.target.value } })} /></Col>
                  <Col md={4}><Form.Label>KAKS / Emsal</Form.Label><Form.Control value={reportData.zoning.kaksEmsal} onChange={(e) => setR({ zoning: { ...reportData.zoning, kaksEmsal: e.target.value } })} /></Col>
                  <Col md={4}><Form.Label>YenÇok (kat)</Form.Label><Form.Control value={reportData.zoning.maxFloors} onChange={(e) => setR({ zoning: { ...reportData.zoning, maxFloors: e.target.value } })} /></Col>
                  <Col md={4}>
                    <Form.Label>Belediye sınırları içinde</Form.Label>
                    <Form.Select value={reportData.zoning.insideMunicipality === null ? '' : reportData.zoning.insideMunicipality ? 'yes' : 'no'} onChange={(e) => setR({ zoning: { ...reportData.zoning, insideMunicipality: e.target.value === '' ? null : e.target.value === 'yes' } })}>
                      <option value="">—</option><option value="yes">Evet</option><option value="no">Hayır</option>
                    </Form.Select>
                  </Col>
                  <Col xs={12}><Form.Label>İmar durumu açıklaması</Form.Label><Form.Control as="textarea" rows={5} value={reportData.zoning.zoningDescription} onChange={(e) => setR({ zoning: { ...reportData.zoning, zoningDescription: e.target.value } })} /></Col>
                  <Col xs={12}><Form.Label>Cezai tutanak / zabıt</Form.Label><Form.Control as="textarea" rows={2} value={reportData.zoning.penaltyRecordNotes} onChange={(e) => setR({ zoning: { ...reportData.zoning, penaltyRecordNotes: e.target.value } })} /></Col>
                </Row>
              )}

              {activeSection === 'factors' && (
                <Row className="g-3">
                  <Col md={6}><Form.Label>Olumlu faktörler</Form.Label><ListEditor items={reportData.factors.positive} placeholder="Olumlu faktör" onChange={(v) => setR({ factors: { ...reportData.factors, positive: v } })} /></Col>
                  <Col md={6}><Form.Label>Olumsuz faktörler</Form.Label><ListEditor items={reportData.factors.negative} placeholder="Olumsuz faktör" onChange={(v) => setR({ factors: { ...reportData.factors, negative: v } })} /></Col>
                </Row>
              )}

              {activeSection === 'comparables' && (
                <>
                  {reportData.comparables.rows.map((row, i) => (
                    <Card key={i} className="mb-2 border">
                      <Card.Body className="py-2">
                        <div className="d-flex justify-content-between mb-2">
                          <strong>{row.label || `Emsal ${i + 1}`}</strong>
                          <Button size="sm" variant="outline-danger" onClick={() => setR({ comparables: { ...reportData.comparables, rows: reportData.comparables.rows.filter((_, j) => j !== i) } })}>Sil</Button>
                        </div>
                        <Row className="g-1">
                          <Col md={6}><Form.Control size="sm" placeholder="Konum" value={row.location} onChange={(e) => patchComparableRow(i, { location: e.target.value })} /></Col>
                          <Col md={6}><Form.Control size="sm" placeholder="Kaynak URL" value={row.sourceUrl} onChange={(e) => patchComparableRow(i, { sourceUrl: e.target.value })} /></Col>
                          <Col md={3}><Form.Control size="sm" placeholder="Sahibinden ilan no" value={row.listingNo ?? ''} onChange={(e) => patchComparableRow(i, { listingNo: e.target.value })} /></Col>
                          <Col md={2}>
                            <TrMoneyInput size="sm" placeholder="m²" decimals="decimal" value={row.areaSqm} onChange={(v) => patchComparableRow(i, { areaSqm: v })} />
                          </Col>
                          <Col md={2}><Form.Control size="sm" placeholder="KAKS" value={row.kaks} onChange={(e) => patchComparableRow(i, { kaks: e.target.value })} /></Col>
                          <Col md={3}>
                            <TrMoneyInput size="sm" placeholder="Pazarlıklı fiyat TL" value={row.negotiatedPrice} onChange={(v) => patchComparableRow(i, { negotiatedPrice: v })} />
                          </Col>
                          <Col md={2}>
                            <TrMoneyInput size="sm" placeholder="TL/m² (otomatik)" value={row.unitPriceTl ?? row.unitPriceUsd} onChange={() => {}} readOnly />
                          </Col>
                          <Col md={12}>
                            <Form.Label className="small mb-1">Emsal fotoğrafı</Form.Label>
                            <Form.Control
                              type="file"
                              size="sm"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={async (e) => {
                                const input = e.target as HTMLInputElement
                                const file = input.files?.[0]
                                if (!file) return
                                try {
                                  await uploadFile(file, 'EMSAL_PHOTO', { emsalIndex: i })
                                } catch (err) {
                                  toast.error(err instanceof Error ? err.message : 'Yükleme hatası')
                                }
                                input.value = ''
                              }}
                            />
                          </Col>
                        </Row>
                      </Card.Body>
                    </Card>
                  ))}
                  <Button size="sm" variant="outline-secondary" className="mb-3" onClick={() => setR({ comparables: { ...reportData.comparables, rows: [...reportData.comparables.rows, createEmptyComparable(reportData.comparables.rows.length + 1)] } })}>+ Emsal ekle</Button>
                  <Form.Label>Emsal seçim gerekçesi</Form.Label>
                  <Form.Control as="textarea" rows={3} className="mb-2" value={reportData.comparables.selectionRationale} onChange={(e) => setR({ comparables: { ...reportData.comparables, selectionRationale: e.target.value } })} />
                  <Form.Label>Hesaplama notları</Form.Label>
                  <Form.Control as="textarea" rows={3} className="mb-2" value={reportData.comparables.calculationNotes} onChange={(e) => setR({ comparables: { ...reportData.comparables, calculationNotes: e.target.value } })} />
                  <Row className="g-2 mt-2">
                    <Col md={3}><TrMoneyInput label="Ort. TL/m²" value={reportData.comparables.averageUnitPriceTl} onChange={(v) => setR({ comparables: { ...reportData.comparables, averageUnitPriceTl: v } })} /></Col>
                    <Col md={3}><TrMoneyInput label="Optimum TL/m²" value={reportData.comparables.optimizedUnitPriceUsd} onChange={(v) => setR({ comparables: { ...reportData.comparables, optimizedUnitPriceUsd: v } })} /></Col>
                  </Row>
                  <EmsalPhotoPreviewGrid documents={documents} emsalCount={reportData.comparables.rows.length} />
                </>
              )}

              {activeSection === 'valuation' && (
                <Row className="g-2">
                  <Col xs={12}><h6 className="mb-2">SPK Lisanslı Denetim Uzmanı</h6></Col>
                  <Col md={4}><Form.Label>Ad soyad</Form.Label><Form.Control value={reportData.valuation.supervisingExpertName} onChange={(e) => setR({ valuation: { ...reportData.valuation, supervisingExpertName: e.target.value } })} /></Col>
                  <Col md={4}><Form.Label>Ünvan</Form.Label><Form.Control value={reportData.valuation.supervisingExpertTitle} onChange={(e) => setR({ valuation: { ...reportData.valuation, supervisingExpertTitle: e.target.value } })} /></Col>
                  <Col md={4}><Form.Label>SPK sicil no</Form.Label><Form.Control value={reportData.valuation.supervisingExpertSpkLicense} onChange={(e) => setR({ valuation: { ...reportData.valuation, supervisingExpertSpkLicense: e.target.value } })} /></Col>
                  <Col xs={12}><hr /><h6 className="mb-2">Gayrimenkul Değerleme Uzmanı</h6></Col>
                  <Col xs={12}><Form.Label>Düzeltme notları</Form.Label><Form.Control as="textarea" rows={2} value={reportData.valuation.correctionNotes} onChange={(e) => setR({ valuation: { ...reportData.valuation, correctionNotes: e.target.value } })} /></Col>
                  <Col md={6}>
                    <Form.Label>Değerleme uzmanı kanaati</Form.Label>
                    <div className="d-flex flex-column gap-1">
                      {SPK_EXPERT_OPINIONS.map((o) => (
                        <Form.Check key={o.value} type="radio" name="expertOpinion" label={o.label} checked={reportData.valuation.expertOpinion === o.value} onChange={() => setR({ valuation: { ...reportData.valuation, expertOpinion: o.value } })} />
                      ))}
                    </div>
                  </Col>
                  <Col xs={12}><Form.Label>Uzman görüşü</Form.Label><Form.Control as="textarea" rows={5} value={reportData.valuation.expertOpinionText} onChange={(e) => setR({ valuation: { ...reportData.valuation, expertOpinionText: e.target.value } })} /></Col>
                  <Col md={4}><Form.Label>Uzman adı</Form.Label><Form.Control value={reportData.valuation.expertName} onChange={(e) => setR({ valuation: { ...reportData.valuation, expertName: e.target.value } })} /></Col>
                  <Col md={4}><Form.Label>SPL sicil no</Form.Label><Form.Control value={reportData.valuation.expertSpkLicense} onChange={(e) => setR({ valuation: { ...reportData.valuation, expertSpkLicense: e.target.value } })} /></Col>
                  <Col md={4}><Form.Label>Ünvan</Form.Label><Form.Control value={reportData.valuation.expertTitle} onChange={(e) => setR({ valuation: { ...reportData.valuation, expertTitle: e.target.value } })} /></Col>
                  <Col md={4}><Form.Label>Uydu enlem</Form.Label><Form.Control type="number" step="any" value={reportData.satellite.lat ?? ''} onChange={(e) => setR({ satellite: { ...reportData.satellite, lat: e.target.value ? Number(e.target.value) : null } })} /></Col>
                  <Col md={4}><Form.Label>Uydu boylam</Form.Label><Form.Control type="number" step="any" value={reportData.satellite.lng ?? ''} onChange={(e) => setR({ satellite: { ...reportData.satellite, lng: e.target.value ? Number(e.target.value) : null } })} /></Col>
                </Row>
              )}

              {activeSection === 'attachments' && (
                <>
                  <Row className="g-2 mb-3">
                    {primaryUploadTypes.map((dt) => (
                      <Col md={6} key={dt.value}>
                        <Form.Label>{dt.label}</Form.Label>
                        <Form.Control
                          type="file"
                          multiple={dt.value === 'PHOTO'}
                          accept={dt.accept}
                          capture={dt.value === 'INSPECTION_SELFIE' ? 'user' : undefined}
                          onChange={async (e) => {
                            const input = e.target as HTMLInputElement
                            const files = Array.from(input.files || [])
                            if (!files.length) return
                            try {
                              await uploadFiles(files, dt.value)
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : 'Yükleme hatası')
                            }
                            input.value = ''
                          }}
                        />
                        {dt.value === 'PHOTO' && (
                          <Form.Text className="text-muted">
                            Birden fazla fotoğraf seçebilirsiniz. Sıralamayı listeden ↑↓ ile değiştirin.
                          </Form.Text>
                        )}
                        {dt.value === 'INSPECTION_SELFIE' && (
                          <Form.Text className="text-muted">Yerinde inceleme selfie kanıtı.</Form.Text>
                        )}
                      </Col>
                    ))}
                  </Row>
                  <Button
                    variant="link"
                    size="sm"
                    className="px-0 mb-2 text-decoration-none"
                    onClick={() => setShowMoreUploads((v) => !v)}
                  >
                    {showMoreUploads ? '▲ Diğer belge türlerini gizle' : '▼ Tapu, imar, imza ve diğer belgeler…'}
                  </Button>
                  <Collapse in={showMoreUploads}>
                    <Row className="g-2 mb-3">
                      {secondaryUploadTypes.map((dt) => (
                        <Col md={6} key={dt.value}>
                          <Form.Label>{dt.label}</Form.Label>
                          <Form.Control
                            type="file"
                            accept={dt.accept}
                            onChange={async (e) => {
                              const input = e.target as HTMLInputElement
                              const files = Array.from(input.files || [])
                              if (!files.length) return
                              try {
                                await uploadFiles(files, dt.value)
                              } catch (err) {
                                toast.error(err instanceof Error ? err.message : 'Yükleme hatası')
                              }
                              input.value = ''
                            }}
                          />
                          {dt.value === 'SIGNATURE_STAMP' && (
                            <Form.Text className="text-muted">İmza ve kaşe PDF son sayfada yer alır.</Form.Text>
                          )}
                        </Col>
                      ))}
                    </Row>
                  </Collapse>
                  <DocumentFileList
                    documents={attachmentDocuments}
                    onDelete={deleteDocument}
                    onMove={moveDocument}
                    onCaptionBlur={saveDocumentCaption}
                  />
                </>
              )}
              <div className="d-none d-lg-flex justify-content-between gap-2 mt-4">
                <Button variant="outline-secondary" onClick={goPrevSection} disabled={!hasPrevSection}>
                  ← Geri
                </Button>
                <Button variant="primary" onClick={goNextSection} disabled={!hasNextSection}>
                  İleri →
                </Button>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <CustomerPickerModal
        show={showCustomerPicker}
        onHide={() => setShowCustomerPicker(false)}
        onSelect={(c) => {
          setSelectedCustomer(c)
          setMeta((m) => ({ ...m, customerId: c.id }))
          setSummary({ customerName: customerLabel(c) })
        }}
      />
    </div>
  )
}
