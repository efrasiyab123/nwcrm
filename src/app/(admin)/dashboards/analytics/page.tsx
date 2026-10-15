import Link from 'next/link'
import { cloneElement, isValidElement } from 'react'
import OverviewChart from './components/OverviewChart'
import styles from './components/PersonalDashboard.module.css'
import PersonalDashboard, { type DashboardWidget } from './components/PersonalDashboard'
import { normalizeDashboardLayout } from '@/lib/dashboard-layout'
import { DEAL_STAGES } from '@/lib/crm-workflow'
import { earningBalance } from '@/lib/earning-balance'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import { serverAccess } from '@/lib/server-record-scope'
import { allRecords, permits, isAdmin } from '@/lib/access-control'
import { listTasks } from '@/lib/task-store'
import { SPK_STATUS_LABELS } from '@/lib/spk-valuation-status'
import { buildActivityReport, resolvePeriod } from '@/lib/personal-activity'
import { withCustomerOffice } from '@/lib/office-scope'
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Günlük İşler' }
const day = (date: Date) => date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
export default async function Page() {
  const actor = await serverAccess()
  if (!actor) redirect('/auth/sign-in')
  const wide = allRecords(actor.role),
    today = day(new Date())
  const [stored, properties, valuations] = await Promise.all([
    listTasks(),
    permits(actor, 'ilan.goruntule')
      ? prisma.property.findMany({
          where: { deletedAt: null, ...(!wide ? { OR: [{ portfolioAdvisorId: actor.id }, { uploadedById: actor.id }] } : {}) },
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            title: true,
            price: true,
            city: true,
            mainimage: true,
            ownerCustomerId: true,
            ownerName: true,
            publishOnWebsite: true,
            currency: true,
            createdAt: true,
          },
          take: 200,
        })
      : [],
    permits(actor, 'ekspertiz.ozel.goruntule')
      ? prisma.privateValuationRequest.findMany({
          where: {
            status: { in: ['DRAFT', 'REQUESTED', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_INFO'] },
            ...(!isAdmin(actor.role) ? { assignedUserId: actor.id } : {}),
          },
          orderBy: [{ deadline: 'asc' }, { requestDate: 'desc' }],
          select: { id: true, propertyLabel: true, reportNo: true, status: true, deadline: true },
          take: 20,
        })
      : [],
  ])
  const tasks = stored.filter(
    (t) =>
      !['DONE', 'ARCHIVED'].includes(t.status) &&
      (wide || t.assigneeUserIds?.includes(actor.id) || t.assigneeUserId === actor.id || t.createdByUserId === actor.id),
  )
  const dated = tasks
    .filter((t) => t.dueDate && Number.isFinite(Date.parse(t.dueDate)))
    .sort((a, b) => Date.parse(a.dueDate!) - Date.parse(b.dueDate!))
  const overdue = dated.filter((t) => day(new Date(t.dueDate!)) < today)
  const todays = dated.filter((t) => day(new Date(t.dueDate!)) === today)
  const incomplete = properties
    .map((p) => ({
      ...p,
      missing: [
        !p.city && 'Konum',
        !p.mainimage && 'Kapak fotoğrafı',
        !(Number(p.price) > 0) && 'Fiyat',
        !p.ownerCustomerId && !p.ownerName && 'Malik',
      ].filter(Boolean),
    }))
    .filter((p) => p.missing.length || !p.publishOnWebsite)
  const [preference, customers, contracts, sales, fields, period] = await Promise.all([
    prisma.crmAccessPolicy.findUnique({ where: { id: `dashboard:${actor.id}` }, select: { data: true } }),
    permits(actor, 'crm.musteri.goruntule')
      ? prisma.customer.findMany({
          where: withCustomerOffice(actor, wide ? {} : { advisorId: actor.id }),
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { id: true, adSoyad: true, sehir: true, createdAt: true },
        })
      : [],
    permits(actor, 'finans.sozlesmeler.goruntule')
      ? prisma.saleAgreement.findMany({
          where: wide ? {} : { ownerId: actor.id },
          orderBy: { updatedAt: 'desc' },
          take: 5,
          select: { id: true, title: true, updatedAt: true },
        })
      : [],
    permits(actor, 'crm.musteri.goruntule')
      ? prisma.crmDeal.groupBy({ by: ['stage'], where: wide ? {} : { advisorId: actor.id }, _count: { _all: true } })
      : [],
    permits(actor, 'saha.kontrol.goruntule')
      ? prisma.fieldInspection.findMany({
          where: {
            status: { in: ['REQUESTED', 'ASSIGNED', 'IN_PROGRESS', 'NEEDS_INFO'] },
            ...(!wide ? { OR: [{ assignedTo: actor.id }, { requestedBy: actor.id }] } : {}),
          },
          take: 5,
          orderBy: { updatedAt: 'desc' },
          select: { id: true, status: true, property: { select: { title: true } } },
        })
      : [],
    permits(actor, 'finans.hakedis.goruntule')
      ? prisma.closingPeriod.findUnique({ where: { year_month: { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) } } })
      : null,
  ])
  const propertyScope = { deletedAt: null, ...(!wide ? { OR: [{ portfolioAdvisorId: actor.id }, { uploadedById: actor.id }] } : {}) }
  const customerScope = withCustomerOffice(actor, wide ? {} : { advisorId: actor.id })
  const monthWindows = Array.from({ length: 6 }, (_, i) => {
    const start = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 6 + i, 1) - 3 * 3600000)
    const end = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 5 + i, 1) - 3 * 3600000)
    return { start, end, label: start.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', month: 'short' }) }
  })
  const [activity, propertyTotal, publishedTotal, customerTotal, balance] = await Promise.all([
    Promise.all(
      monthWindows.map(async (m) => {
        const [listings, customers] = await Promise.all([
          permits(actor, 'ilan.goruntule') ? prisma.property.count({ where: { ...propertyScope, createdAt: { gte: m.start, lt: m.end } } }) : null,
          permits(actor, 'crm.musteri.goruntule')
            ? prisma.customer.count({ where: { ...customerScope, createdAt: { gte: m.start, lt: m.end } } })
            : null,
        ])
        return { label: m.label, listings, customers }
      }),
    ),
    permits(actor, 'ilan.goruntule') ? prisma.property.count({ where: propertyScope }) : 0,
    permits(actor, 'ilan.goruntule') ? prisma.property.count({ where: { ...propertyScope, publishOnWebsite: true } }) : 0,
    permits(actor, 'crm.musteri.goruntule') ? prisma.customer.count({ where: customerScope }) : 0,
    period ? earningBalance(prisma, actor.id, period.id) : null,
  ])
  const amount = (n: number, currency = 'TRY') => new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)
  const date = (d: Date) => d.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short' })
  const empty = (text: string, href?: string, label = 'İncele') => (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}>✓</span>
      <strong>{text}</strong>
      <span>Yeni kayıtlar burada görünecek.</span>
      {href && <Link href={href}>{label} ↗</Link>}
    </div>
  )
  const footerLink = (href: string, label: string) => (
    <Link className={styles.footerLink} href={href}>
      {label}
      <span>↗</span>
    </Link>
  )
  const taskList = (items: typeof tasks) =>
    items.length ? (
      <div className={styles.timeline}>
        {items.slice(0, 6).map((t) => (
          <Link key={t.id} href={`/pages/calendar?task=${encodeURIComponent(t.id)}`}>
            <time>
              {new Date(t.dueDate!).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' })}
              <small>{date(new Date(t.dueDate!))}</small>
            </time>
            <span className={styles.timelineDot} />
            <span>
              <strong>{t.title}</strong>
              <small>{t.taskType}</small>
            </span>
            <span className={styles.arrow}>↗</span>
          </Link>
        ))}
      </div>
    ) : (
      empty('Takvimin bu bölümünde bekleyen iş yok.', '/pages/calendar', 'Ajandayı aç')
    )
  const totalDeals = sales.reduce((n, s) => n + s._count._all, 0)
  const stat = (id: string, title: string, value: number, description: string, icon: string, accent: string): DashboardWidget => ({
    id,
    title,
    compact: true,
    accent,
    content: (
      <div className={styles.stat}>
        <span className={styles.statNumber}>{value.toLocaleString('tr-TR')}</span>
        <span className={styles.statIcon} aria-hidden="true">
          {icon}
        </span>
        <span className={styles.statNote}>{description}</span>
      </div>
    ),
  })
  const widgets: DashboardWidget[] = [
    stat('today-count', 'Bugünkü ajanda', todays.length, 'Randevu ve takip', '◷', '#007aff'),
    stat('overdue-count', 'Geciken işler', overdue.length, overdue.length ? 'Takip etmen gereken işler' : 'Her şey yolunda', '↗', '#ff9f0a'),
    ...(permits(actor, 'ilan.goruntule')
      ? [stat('listing-count', 'Toplam portföy', propertyTotal, `${publishedTotal} ilan web sitesinde yayında`, '⌂', '#5e5ce6')]
      : []),
    ...(permits(actor, 'crm.musteri.goruntule')
      ? [stat('valuation-count', 'Müşteri ağı', customerTotal, 'Yetkin dahilindeki müşteriler', '◎', '#30b08f')]
      : permits(actor, 'ekspertiz.ozel.goruntule')
        ? [stat('valuation-count', 'Bekleyen ekspertiz', valuations.length, 'İlk 20 bekleyen dosya', '◎', '#30b08f')]
        : []),
  ]
  if (permits(actor, 'ilan.goruntule') || permits(actor, 'crm.musteri.goruntule'))
    widgets.push({ id: 'activity', title: 'Ofisin ritmi', subtitle: 'Portföy ve müşteri gelişimi', content: <OverviewChart points={activity} /> })
  if (permits(actor, 'ilan.goruntule'))
    widgets.push({
      id: 'portfolio',
      title: 'Portföye bir bakış',
      subtitle: 'Güncel yayın durumu',
      content: (
        <>
          <div className={styles.donutWrap}>
            <div
              className={styles.donut}
              role="img"
              aria-label={`${propertyTotal} ilan: ${publishedTotal} yayında, ${propertyTotal - publishedTotal} yayında değil`}
              style={{
                background: propertyTotal
                  ? `conic-gradient(#007aff 0 ${(publishedTotal / propertyTotal) * 100}%, var(--dash-track) 0 100%)`
                  : 'var(--dash-track)',
              }}>
              <div>
                <strong>{propertyTotal}</strong>
                <span>toplam ilan</span>
              </div>
            </div>
          </div>
          <div className={styles.splitRow}>
            <span>
              <i style={{ background: '#007aff' }} />
              Yayında
            </span>
            <strong>{publishedTotal}</strong>
          </div>
          <div className={styles.splitRow}>
            <span>
              <i style={{ background: 'var(--dash-track)' }} />
              Yayında değil
            </span>
            <strong>{propertyTotal - publishedTotal}</strong>
          </div>
          {footerLink('/property/list', 'Portföyü görüntüle')}
        </>
      ),
    })
  const links = [
    ['Yeni ilan', '/property/add', 'ilan.ekle', '＋'],
    ['Müşteri ekle', '/customers/add', 'crm.musteri.ekle', '◎'],
    ['Sözleşme', '/panel/finans/sozlesmeler', 'finans.sozlesmeler.goruntule', '▤'],
    ['Ekspertiz', '/panel/ekspertiz/ozel', 'ekspertiz.ozel.goruntule', '⌕'],
    ['Malikler', '/owners/list-view', 'crm.malik.goruntule', '⌂'],
    ['Ofis içi chat', '/messages', 'yonetim.gorevler.goruntule', '↗'],
  ].filter(([, , permission]) => permits(actor, permission))
  widgets.push(
    {
      id: 'quick',
      title: 'Hızlı başlangıç',
      subtitle: 'Bir sonraki işin, tek dokunuş uzağında.',
      content: (
        <div className={styles.quickGrid}>
          {links.map(([label, href, , icon]) => (
            <Link key={href} href={href}>
              <span aria-hidden="true">{icon}</span>
              {label}
            </Link>
          ))}
        </div>
      ),
    },
    { id: 'today', title: 'Bugünün planı', subtitle: `${todays.length} randevu ve takip · İstanbul saati`, content: taskList(todays) },
    { id: 'overdue', title: 'Takip bekleyen işler', subtitle: 'Gecikmiş randevu ve görevler', content: taskList(overdue) },
    {
      id: 'upcoming',
      title: 'Sıradaki adımlar',
      subtitle: 'Bugünden sonraki ilk 6 iş',
      content: taskList(dated.filter((t) => day(new Date(t.dueDate!)) > today)),
    },
  )
  if (permits(actor, 'ilan.goruntule'))
    widgets.push({
      id: 'listings',
      title: 'Portföy kontrol masası',
      subtitle: 'Son güncellenen ilanlar · En fazla 6 kayıt',
      content: (
        <>
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>İlan / Konum</th>
                  <th>Fiyat</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {properties.slice(0, 6).map((p) => {
                  const issues = incomplete.find((i) => i.id === p.id)
                  return (
                    <tr key={p.id}>
                      <td>
                        <Link
                          className={styles.propertyCell}
                          href={permits(actor, 'ilan.duzenle') ? `/property/edit/${p.id}` : `/property/details/${p.id}`}>
                          <span className={styles.propertyIcon} aria-hidden="true">
                            ⌂
                          </span>
                          <span>
                            <strong>{p.title}</strong>
                            <small>{p.city || 'Konum belirtilmedi'}</small>
                          </span>
                        </Link>
                      </td>
                      <td className={styles.money}>{p.price === null ? '—' : amount(Number(p.price), p.currency || 'TRY')}</td>
                      <td>
                        <span className={`${styles.badge} ${issues ? styles.amber : styles.green}`}>{issues ? 'Kontrol gerekli' : 'Hazır'}</span>
                        <small className={styles.cellNote}>{issues ? issues.missing.join(', ') || 'Yayında değil' : 'Yayında'}</small>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!properties.length && empty('Henüz portföy kaydı yok.')}
          {footerLink('/property/list', 'Tüm ilanları görüntüle')}
        </>
      ),
    })
  if (permits(actor, 'crm.musteri.goruntule')) {
    widgets.push({
      id: 'customers',
      title: 'Yeni bağlantılar',
      subtitle: 'Son eklenen 5 müşteri',
      content: (
        <>
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Müşteri</th>
                  <th>Şehir</th>
                  <th>Eklenme</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link className={styles.personCell} href={`/customers/details?id=${c.id}`}>
                        <span className={styles.avatar}>{c.adSoyad.trim().slice(0, 1).toLocaleUpperCase('tr-TR')}</span>
                        <strong>{c.adSoyad}</strong>
                      </Link>
                    </td>
                    <td>{c.sehir || '—'}</td>
                    <td className={styles.nowrap}>{date(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!customers.length && empty('Henüz sana bağlı müşteri yok.')}
          {footerLink('/customers/list-view', 'Müşterileri görüntüle')}
        </>
      ),
    })
    widgets.push({
      id: 'sales',
      title: 'Satış yolculuğu',
      subtitle: `${totalDeals} işlem · Aşamalara göre dağılım`,
      content: (
        <>
          <div className={styles.pipeline}>
            {Object.entries(DEAL_STAGES).map(([key, label], i) => {
              const n = sales.find((s) => s.stage === key)?._count._all || 0
              return (
                <div key={key}>
                  <span>{label}</span>
                  <div className={styles.track}>
                    <i
                      style={{
                        width: `${totalDeals ? (n / totalDeals) * 100 : 0}%`,
                        background: ['#007aff', '#409cff', '#5e5ce6', '#af52de', '#ff9f0a', '#32ade6', '#30b08f', '#ff6961'][i],
                      }}
                    />
                  </div>
                  <strong>{n}</strong>
                </div>
              )
            })}
          </div>
          {!totalDeals && <p className={styles.muted}>Henüz satış işlemi yok. İlk kayıtla grafik oluşacak.</p>}
          {footerLink('/panel/crm/satis-merkezi', 'Satış merkezini aç')}
        </>
      ),
    })
  }
  if (permits(actor, 'ekspertiz.ozel.goruntule'))
    widgets.push({
      id: 'valuations',
      title: 'Ekspertiz masası',
      subtitle: 'İlk 20 bekleyen dosya',
      content: (
        <>
          {valuations.length ? (
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Dosya</th>
                    <th>Aşama</th>
                    <th>Son tarih</th>
                  </tr>
                </thead>
                <tbody>
                  {valuations.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <Link href={`/panel/ekspertiz/ozel?requestId=${v.id}`}>{v.propertyLabel || v.reportNo || 'Ekspertiz talebi'}</Link>
                      </td>
                      <td>
                        <span className={styles.badge}>{SPK_STATUS_LABELS[v.status] || v.status}</span>
                      </td>
                      <td>{v.deadline ? date(v.deadline) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            empty('Bekleyen ekspertiz dosyan yok.')
          )}
          {footerLink('/panel/ekspertiz/ozel', 'Ekspertizleri görüntüle')}
        </>
      ),
    })
  if (permits(actor, 'finans.sozlesmeler.goruntule'))
    widgets.push({
      id: 'contracts',
      title: 'Son belgeler',
      subtitle: 'En son güncellenen 5 kayıt',
      content: (
        <>
          {contracts.length
            ? contracts.map((c) => (
                <div key={c.id} className={styles.documentRow}>
                  <span className={styles.documentIcon}>▤</span>
                  <strong>
                    {c.title}
                    <small>Son güncelleme · {date(c.updatedAt)}</small>
                  </strong>
                  <span className={styles.badge}>Kayıtlı</span>
                </div>
              ))
            : empty('Henüz kaydedilmiş belge yok.')}
          {footerLink('/panel/finans/sozlesmeler', 'Sözleşmeleri aç')}
        </>
      ),
    })
  if (permits(actor, 'saha.kontrol.goruntule'))
    widgets.push({
      id: 'field',
      title: 'Sahadan haberler',
      subtitle: 'Son güncellenen 5 açık saha işi',
      content: (
        <>
          {fields.length
            ? fields.map((f) => (
                <div className={styles.documentRow} key={f.id}>
                  <span className={styles.documentIcon}>⌖</span>
                  <strong>
                    {f.property.title}
                    <small>
                      {
                        { REQUESTED: 'Talep edildi', ASSIGNED: 'Atandı', IN_PROGRESS: 'Devam ediyor', NEEDS_INFO: 'Bilgi bekleniyor' }[
                          f.status as 'REQUESTED' | 'ASSIGNED' | 'IN_PROGRESS' | 'NEEDS_INFO'
                        ]
                      }
                    </small>
                  </strong>
                </div>
              ))
            : empty('Bekleyen saha işi yok.')}
          {footerLink('/panel/saha/kontrol', 'Saha işlerini görüntüle')}
        </>
      ),
    })
  if (permits(actor, 'finans.hakedis.goruntule'))
    widgets.push({
      id: 'earnings',
      title: 'Kazancım',
      subtitle: `${today.slice(0, 7)} · Kişisel kazanç özeti`,
      content: (
        <>
          {balance ? (
            <>
              <div className={styles.earningNumber}>{amount(balance.net)}</div>
              <span className={styles.muted}>Net hakediş</span>
              <div className={styles.splitRow}>
                <span>Ödenen</span>
                <strong>{amount(balance.paid)}</strong>
              </div>
              <div className={styles.splitRow}>
                <span>Kalan</span>
                <strong>{amount(balance.remaining)}</strong>
              </div>
              <p className={styles.muted}>Hesaplanmış kalemlerdir. Ödeme için broker onayı gerekir.</p>
            </>
          ) : (
            empty('Bu ayın kazanç dönemi henüz açılmadı.')
          )}
          {footerLink('/panel/finans/hakedis', 'Kazanç detayını aç')}
        </>
      ),
    })
  // This week's own customer work, linking to the printable summary.
  const week = await buildActivityReport(actor.id, resolvePeriod('bu-hafta'), 'Bu hafta').catch(() => null)
  const weekLinks = week
    ? ([
        ['ARIYOR', `${week.summary.ARIYOR} kişi yer arıyor`],
        ['TAKAS', `${week.summary.TAKAS} takas`],
        ['YENI', `${week.summary.YENI} yeni müşteri`],
        ['GORUSME', `${week.summary.GORUSME} görüşme`],
      ] as const)
    : []
  return (
    <div className={styles.workspace}>
      <div className={styles.hero}>
        <div>
          <div className={styles.eyebrow}>
            NEW WORLD <span> / </span> {wide ? 'OFİS ÖZETİ' : 'ÇALIŞMA ALANIM'}
          </div>
          <h1>Her şey, bir bakışta.</h1>
          <p>İşlerin, portföyün ve yeni fırsatların. Gününü buradan yönet.</p>
        </div>
        <div className={styles.heroRight}>
          <span className={styles.datePill}>
            {new Date().toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', weekday: 'long' })}
          </span>
          <Link href="/pages/calendar">
            Ajandayı aç <span>↗</span>
          </Link>
        </div>
      </div>
      {week && (
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3 small">
          <strong className="me-1">Bu hafta sizin:</strong>
          {weekLinks.map(([tag, text]) => (
            <Link key={tag} href={`/panel/crm/ozetim?donem=bu-hafta&etiket=${tag}`} className="btn btn-sm btn-outline-primary rounded-pill">
              {text}
            </Link>
          ))}
          {week.summary.GECIKEN > 0 && (
            <Link href="/panel/crm/hatirlatmalar" className="btn btn-sm btn-danger rounded-pill">
              {week.summary.GECIKEN} hatırlatma gecikti
            </Link>
          )}
          <Link href="/panel/crm/ozetim" className="ms-auto">
            Haftalık raporu yazdır ↗
          </Link>
        </div>
      )}
      <PersonalDashboard
        widgets={widgets.map((w) => ({ ...w, content: isValidElement(w.content) ? cloneElement(w.content, { key: w.id }) : w.content }))}
        initialLayout={normalizeDashboardLayout(preference?.data)}
      />
    </div>
  )
}
