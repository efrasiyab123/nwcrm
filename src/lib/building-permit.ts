// İnşaat takibi: aşamalar (ruhsat → kat irtifakı → inşaat → iskân → kat mülkiyeti),
// her aşamanın belge listesi, durumlar ve yasal süreler.
// Hem sunucu hem tarayıcı tarafında kullanılır; sadece sabit veri ve saf fonksiyonlar içerir.

/** result: issued by the authority at the end of the stage (e.g. the permit itself) — not needed to submit, needed to complete. */
export type PermitDoc = { key: string; label: string; optional?: boolean; result?: boolean }
export type PermitDocGroup = { title: string; docs: PermitDoc[] }
export type BuildingStage = {
  key: string
  label: string
  short: string
  /** Where the file is submitted, used in the "… Gönderildi" status label. */
  authority: string | null
  description: string
  groups: PermitDocGroup[]
}

export const BUILDING_STAGES: BuildingStage[] = [
  {
    key: 'RUHSAT',
    label: 'Yapı Ruhsatı',
    short: 'Ruhsat',
    authority: 'Belediyeye',
    description: 'Ruhsat başvurusu için gereken belgeler toplanır, belediyeye verilir ve ruhsat alınır.',
    groups: [
      {
        title: 'Mülkiyet ve Başvuru',
        docs: [
          { key: 'DILEKCE', label: 'Başvuru dilekçesi' },
          { key: 'TAPU', label: 'Tapu kaydı / takyidat belgesi' },
          { key: 'MUVAFAKAT', label: 'Hissedar muvafakatnamesi (noter)' },
          { key: 'VEKALET', label: 'Vekâletname' },
          { key: 'KAT_KARSILIGI', label: 'Kat karşılığı inşaat sözleşmesi' },
        ],
      },
      {
        title: 'İmar ve Harita',
        docs: [
          { key: 'IMAR_DURUMU', label: 'İmar durumu belgesi' },
          { key: 'APLIKASYON', label: 'Aplikasyon krokisi' },
          { key: 'ROPERLI', label: 'Röperli kroki' },
          { key: 'YOL_KOTU', label: 'Yol kotu / plankote' },
        ],
      },
      {
        title: 'Projeler',
        docs: [
          { key: 'MIMARI', label: 'Mimari proje' },
          { key: 'STATIK', label: 'Statik (betonarme/çelik) proje' },
          { key: 'ZEMIN_ETUDU', label: 'Zemin etüdü raporu' },
          { key: 'MEKANIK', label: 'Mekanik tesisat projesi' },
          { key: 'ELEKTRIK', label: 'Elektrik projesi' },
          { key: 'ISI_YALITIM', label: 'Isı yalıtım projesi / enerji hesabı' },
          { key: 'ASANSOR', label: 'Asansör projesi' },
          { key: 'OTOPARK_PROJE', label: 'Otopark projesi' },
          { key: 'PEYZAJ', label: 'Peyzaj projesi' },
          { key: 'SIGINAK', label: 'Sığınak projesi' },
        ],
      },
      {
        title: 'Kurum Görüşleri',
        docs: [
          { key: 'ELEKTRIK_GORUS', label: 'Elektrik dağıtım görüşü' },
          { key: 'SU_GORUS', label: 'Su / kanalizasyon görüşü' },
          { key: 'DOGALGAZ_GORUS', label: 'Doğalgaz görüşü' },
          { key: 'ITFAIYE_GORUS', label: 'İtfaiye görüşü' },
        ],
      },
      {
        title: 'Yapı Denetim ve Teknik Sorumlular',
        docs: [
          { key: 'YAPI_DENETIM', label: 'Yapı denetim hizmet sözleşmesi' },
          { key: 'MUELLIF_TAAHHUT', label: 'Proje müellifi taahhütnameleri' },
          { key: 'SANTIYE_SEFI', label: 'Şantiye şefi taahhütnamesi' },
          { key: 'MUTEAHHIT_YETKI', label: 'Müteahhit yetki belgesi' },
        ],
      },
      {
        title: 'Harç ve Ödemeler',
        docs: [
          { key: 'HARC_DEKONT', label: 'Ruhsat harcı dekontu' },
          { key: 'OTOPARK_BEDELI', label: 'Otopark bedeli dekontu' },
          { key: 'ODA_UCRETLERI', label: 'Meslek odası ücretleri' },
        ],
      },
      {
        title: 'Sonuç',
        docs: [
          { key: 'RUHSAT_BELGESI', label: 'Yapı ruhsatı (onaylı)', result: true },
          { key: 'DIGER', label: 'Diğer belgeler', optional: true },
        ],
      },
    ],
  },
  {
    key: 'KAT_IRTIFAKI',
    label: 'Kat İrtifakı',
    short: 'Kat İrtifakı',
    authority: 'Tapuya',
    description: 'Ruhsat ve onaylı mimari projeyle tapu müdürlüğünde kat irtifakı kurulur; bağımsız bölümler satılabilir hale gelir.',
    groups: [
      {
        title: 'Tapu Başvurusu',
        docs: [
          { key: 'KI_RUHSAT', label: 'Yapı ruhsatı sureti' },
          { key: 'KI_MIMARI', label: 'Onaylı mimari proje' },
          { key: 'KI_YONETIM_PLANI', label: 'Yönetim planı' },
          { key: 'KI_APLIKASYON', label: 'Yapı aplikasyon projesi / vaziyet planı' },
          { key: 'KI_ARSA_PAYI', label: 'Bağımsız bölüm listesi ve arsa payı cetveli' },
          { key: 'KI_MALIK_ONAY', label: 'Ortak maliklerin yazılı onayı' },
          { key: 'KI_HARC', label: 'Tapu harcı / döner sermaye dekontu' },
        ],
      },
      {
        title: 'Sonuç',
        docs: [
          { key: 'KI_TAPULAR', label: 'Kat irtifaklı tapular', result: true },
          { key: 'KI_DIGER', label: 'Diğer belgeler', optional: true },
        ],
      },
    ],
  },
  {
    key: 'INSAAT',
    label: 'İnşaat Süreci',
    short: 'İnşaat',
    authority: null,
    description: 'Şantiye açılır, yapı denetim kontrolleri ve hakedişlerle inşaat ilerlemesi takip edilir.',
    groups: [
      {
        title: 'Başlangıç',
        docs: [
          { key: 'INS_YER_TESLIM', label: 'Yer teslim / inşaata başlama tutanağı' },
          { key: 'INS_SGK_TESCIL', label: 'SGK işyeri tescil belgesi' },
          { key: 'INS_SANTIYE_SEFI', label: 'Şantiye şefi görevlendirme yazısı' },
        ],
      },
      {
        title: 'Yapı Denetim',
        docs: [
          { key: 'INS_TEMEL', label: 'Temel / subasman seviye tespit tutanağı' },
          { key: 'INS_HAKEDIS', label: 'Yapı denetim hakediş raporları', optional: true },
          { key: 'INS_LABORATUVAR', label: 'Beton / çelik laboratuvar raporları', optional: true },
          { key: 'INS_IS_BITIRME', label: 'Yapı denetim iş bitirme tutanağı' },
        ],
      },
      {
        title: 'Şantiye',
        docs: [
          { key: 'INS_FOTO', label: 'Şantiye fotoğrafları', optional: true },
          { key: 'INS_DIGER', label: 'Diğer belgeler', optional: true },
        ],
      },
    ],
  },
  {
    key: 'ISKAN',
    label: 'İskân (Yapı Kullanma İzni)',
    short: 'İskân',
    authority: 'Belediyeye',
    description: 'İnşaat bitince ruhsata uygunluk denetlenir ve yapı kullanma izin belgesi alınır.',
    groups: [
      {
        title: 'Başvuru',
        docs: [
          { key: 'ISK_DILEKCE', label: 'İskân başvuru dilekçesi' },
          { key: 'ISK_IS_BITIRME', label: 'Yapı denetim iş bitirme tutanağı' },
          { key: 'ISK_FENNI_MESUL', label: 'Fenni mesul raporları' },
          { key: 'ISK_EKB', label: 'Enerji kimlik belgesi (yetkili uzman)' },
          { key: 'ISK_FOTO', label: 'Yapı fotoğrafları' },
        ],
      },
      {
        title: 'İlişiksizlik',
        docs: [
          { key: 'ISK_SGK', label: 'SGK ilişiksizlik belgesi' },
          { key: 'ISK_VERGI', label: 'Vergi dairesi borcu yoktur yazısı' },
          { key: 'ISK_BELEDIYE', label: 'Belediye borcu yoktur yazısı' },
        ],
      },
      {
        title: 'Teknik Uygunluk',
        docs: [
          { key: 'ISK_ASANSOR', label: 'Asansör tescil belgesi' },
          { key: 'ISK_ITFAIYE', label: 'İtfaiye uygunluk raporu' },
          { key: 'ISK_SIGINAK', label: 'Sığınak uygunluk yazısı' },
          { key: 'ISK_NUMARATAJ', label: 'Numarataj belgesi' },
          { key: 'ISK_ABONELIK', label: 'Elektrik / su / doğalgaz abonelik belgeleri' },
        ],
      },
      {
        title: 'Harç ve Sonuç',
        docs: [
          { key: 'ISK_HARC', label: 'İskân harcı dekontu' },
          { key: 'ISK_BELGE', label: 'Yapı kullanma izin belgesi (onaylı)', result: true },
          { key: 'ISK_DIGER', label: 'Diğer belgeler', optional: true },
        ],
      },
    ],
  },
  {
    key: 'KAT_MULKIYETI',
    label: 'Kat Mülkiyeti',
    short: 'Kat Mülkiyeti',
    authority: 'Tapuya',
    description: 'İskân ile tapu müdürlüğüne başvurulur; kat irtifakı tapuları kat mülkiyetine çevrilir.',
    groups: [
      {
        title: 'Tapu Başvurusu',
        docs: [
          { key: 'KM_ISKAN', label: 'Yapı kullanma izin belgesi sureti' },
          { key: 'KM_BASVURU', label: 'Kat mülkiyetine geçiş başvurusu' },
          { key: 'KM_HARC', label: 'Tapu harcı / döner sermaye dekontu' },
        ],
      },
      {
        title: 'Sonuç',
        docs: [
          { key: 'KM_TAPULAR', label: 'Kat mülkiyetli tapular', result: true },
          { key: 'KM_DIGER', label: 'Diğer belgeler', optional: true },
        ],
      },
    ],
  },
]

export const FINAL_STAGE = { key: 'TAMAMLANDI', label: 'Tamamlandı', short: 'Tamamlandı' }
export const BUILDING_STAGE_KEYS = [...BUILDING_STAGES.map((s) => s.key), FINAL_STAGE.key]

export function stageIndex(key: string) {
  const i = BUILDING_STAGE_KEYS.indexOf(key)
  return i < 0 ? 0 : i
}
export function buildingStage(key: string) {
  return BUILDING_STAGES.find((s) => s.key === key) ?? null
}
export function stageLabel(key: string) {
  return buildingStage(key)?.label ?? (key === FINAL_STAGE.key ? FINAL_STAGE.label : key)
}

/** Information asked when a stage is completed, before moving on. */
export const STAGE_COMPLETION_FIELDS: Record<string, { key: string; label: string; type: 'text' | 'date' }[]> = {
  RUHSAT: [
    { key: 'permitNo', label: 'Ruhsat No', type: 'text' },
    { key: 'permitDate', label: 'Ruhsat Tarihi', type: 'date' },
  ],
  KAT_IRTIFAKI: [{ key: 'easementDate', label: 'Kat İrtifakı Tescil Tarihi', type: 'date' }],
  INSAAT: [{ key: 'constructionEndDate', label: 'İnşaat Bitiş (İş Bitirme) Tarihi', type: 'date' }],
  ISKAN: [
    { key: 'occupancyPermitNo', label: 'İskân Belge No', type: 'text' },
    { key: 'occupancyPermitDate', label: 'İskân Tarihi', type: 'date' },
  ],
  KAT_MULKIYETI: [{ key: 'condominiumDate', label: 'Kat Mülkiyeti Tescil Tarihi', type: 'date' }],
}

export const BUILDING_STATUSES = [
  { value: 'HAZIRLIK', label: 'Hazırlık', bg: 'secondary' },
  { value: 'BEKLIYOR', label: 'Belge Bekleniyor', bg: 'warning' },
  { value: 'HAZIR', label: 'Gönderime Hazır', bg: 'success' },
  { value: 'BASVURU', label: 'Gönderildi', bg: 'info' },
  { value: 'EKSIK', label: 'Eksik Belge', bg: 'danger' },
  { value: 'DEVAM', label: 'Devam Ediyor', bg: 'primary' },
  { value: 'DURDU', label: 'Durduruldu', bg: 'dark' },
  { value: 'IPTAL', label: 'İptal', bg: 'dark' },
] as const
export const BUILDING_STATUS_VALUES: string[] = BUILDING_STATUSES.map((s) => s.value)

/** Status label in the context of a stage: "Gönderildi" becomes "Belediyeye Gönderildi" or "Tapuya Gönderildi". */
export function buildingStatus(value: string, stage?: string) {
  const s = BUILDING_STATUSES.find((x) => x.value === value) ?? { value, label: value, bg: 'secondary' }
  const authority = stage ? buildingStage(stage)?.authority : null
  return value === 'BASVURU' && authority ? { ...s, label: `${authority} Gönderildi` } : s
}

/** Statuses offered on a stage: the construction stage has no submission. */
export function statusesForStage(stage: string) {
  if (stage === 'INSAAT') return BUILDING_STATUSES.filter((s) => ['HAZIRLIK', 'DEVAM', 'DURDU', 'IPTAL'].includes(s.value))
  if (stage === FINAL_STAGE.key) return []
  return BUILDING_STATUSES.filter((s) => s.value !== 'DEVAM')
}

export const PERMIT_DOCS: (PermitDoc & { stage: string })[] = BUILDING_STAGES.flatMap((st) =>
  st.groups.flatMap((g) => g.docs.map((d) => ({ ...d, stage: st.key }))),
)
export const PERMIT_DOC_KEYS: string[] = PERMIT_DOCS.map((d) => d.key)
export function permitDocLabel(key: string) {
  return PERMIT_DOCS.find((d) => d.key === key)?.label ?? key
}

/**
 * Required documents of a stage with no upload and not marked "not needed".
 * forSubmission leaves out the stage's result documents (the permit, the tapular…), which only arrive after submitting.
 */
export function missingPermitDocs(stage: string, uploadedTypes: Iterable<string>, notRequired: Iterable<string>, forSubmission = false) {
  const have = new Set(uploadedTypes)
  const skip = new Set(notRequired)
  return PERMIT_DOCS.filter((d) => d.stage === stage && !d.optional && !(forSubmission && d.result) && !have.has(d.key) && !skip.has(d.key))
}
export function requiredDocCount(stage: string, notRequired: Iterable<string>) {
  const skip = new Set(notRequired)
  return PERMIT_DOCS.filter((d) => d.stage === stage && !d.optional && !skip.has(d.key)).length
}

// --- Yasal süreler (3194 / PAİY): ruhsattan itibaren 2 yılda başlama, 5 yılda bitirme ---
export function addYears(date: Date, years: number) {
  const d = new Date(date)
  d.setFullYear(d.getFullYear() + years)
  return d
}
export function permitDeadlines(p: { permitDate?: string | Date | null; constructionStartDate?: string | Date | null; occupancyPermitDate?: string | Date | null }) {
  if (!p.permitDate) return null
  const permit = new Date(p.permitDate)
  return {
    startBy: p.constructionStartDate ? null : addYears(permit, 2),
    finishBy: p.occupancyPermitDate ? null : addYears(permit, 5),
  }
}
export function daysUntil(date: Date, now = new Date()) {
  return Math.ceil((date.getTime() - now.getTime()) / 86_400_000)
}

export const PERMIT_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
export const PERMIT_FILE_MAX_BYTES = 25 * 1024 * 1024
