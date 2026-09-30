import { serverRecordScope } from '@/lib/server-record-scope'
import { applyCustomerSearch } from '@/lib/customer-search-where'
import { prisma } from '@/lib/db'
import { buildWhere } from '../lib/buildWhere'
import PrintTrigger from './components/PrintTrigger'

export const dynamic = 'force-dynamic'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

type TalepLike = {
  kategori?: string
  islemTipi?: string
  paraBirimi?: string
  butceMin?: string
  butceMax?: string
  minM2?: string
  maxM2?: string
  odaMin?: string
  odaMax?: string
  banyoMin?: string
  sehir?: string
  ilce?: string
  mahalle?: string
  aciklama?: string
  ozelKriterler?: string
  [key: string]: unknown
}

function talepSatir(t: TalepLike): string {
  const parts: string[] = []
  if (t.kategori) parts.push(t.kategori)
  if (t.islemTipi) parts.push(t.islemTipi)
  const butce = [t.butceMin, t.butceMax].filter(Boolean).join(' - ')
  if (butce) parts.push(`${butce} ${t.paraBirimi || 'TRY'}`)
  const m2 = [t.minM2, t.maxM2].filter(Boolean).join('-')
  if (m2) parts.push(`${m2} m²`)
  const oda = [t.odaMin, t.odaMax].filter(Boolean).join('+')
  if (oda) parts.push(`${oda} oda`)
  if (t.banyoMin) parts.push(`${t.banyoMin} banyo`)
  const konum = [t.sehir, t.ilce, t.mahalle].filter(Boolean).join(', ')
  if (konum) parts.push(konum)
  if (t.aciklama) parts.push(t.aciklama)
  if (t.ozelKriterler) parts.push(t.ozelKriterler)
  return parts.join(' • ') || '—'
}

export default async function CustomerListPrintPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const params = await searchParams
  const scope = await serverRecordScope()
  const where = await applyCustomerSearch(prisma, { ...buildWhere(params ?? {}), ...(!scope.all ? { advisorId: scope.id } : {}) }, params.q)

  const customers = await prisma.customer.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 500,
  })

  const tarih = new Date().toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const filtreMetni = [
    typeof params.q === 'string' && `Arama: ${params.q}`,
    params.adSoyad && `Ad: ${params.adSoyad}`,
    params.tip && `Tip: ${params.tip}`,
    params.durum && `Durum: ${params.durum}`,
    params.sehir && `Şehir: ${params.sehir}`,
    params.ilce && `İlçe: ${params.ilce}`,
    params.mahalle && `Mahalle: ${params.mahalle}`,
    params.aralikMin && `Bütçe min: ${params.aralikMin}`,
    params.aralikMax && `Bütçe max: ${params.aralikMax}`,
    params.kaynak && `Kaynak: ${params.kaynak}`,
  ]
    .filter(Boolean)
    .join(' | ')

  return (
    <>
      <PrintTrigger />
      <div id="print-area">
        <div style={{ marginBottom: 16 }}>
          <h1 className="mb-1" style={{ fontSize: 20, fontWeight: 700 }}>
            Müşteriler Listesi
          </h1>
          <p className="text-muted mb-0" style={{ fontSize: 12 }}>
            {tarih}
            {filtreMetni ? ` • Filtre: ${filtreMetni}` : ''}
          </p>
        </div>

        <table className="table table-bordered table-sm mb-4" style={{ fontSize: 11 }}>
          <thead className="table-light">
            <tr>
              <th>Ad Soyad</th>
              <th>Firma</th>
              <th>Telefon</th>
              <th>Tip</th>
              <th>Durum</th>
              <th>Bütçe aralığı</th>
              <th>Şehir / İlçe / Mahalle</th>
              <th>Kayıt tarihi</th>
            </tr>
          </thead>
          <tbody>
            {customers.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center text-muted">
                  Kayıt yok
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id}>
                  <td>{c.adSoyad}</td>
                  <td>{c.firmaAdi ?? '—'}</td>
                  <td>{c.telefon}</td>
                  <td>{c.tip ?? '—'}</td>
                  <td>{c.durum ?? '—'}</td>
                  <td>
                    {[c.aralikMin, c.aralikMax].filter(Boolean).join(' - ') || '—'}
                  </td>
                  <td>{[c.sehir, c.ilce, c.mahalle].filter(Boolean).join(', ') || '—'}</td>
                  <td>{new Date(c.createdAt).toLocaleDateString('tr-TR')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <h2 className="mb-2" style={{ fontSize: 14, fontWeight: 600, borderBottom: '1px solid #dee2e6', paddingBottom: 4 }}>
          Talepler Bölgesi
        </h2>
        {customers.length === 0 ? (
          <p className="text-muted small">Kayıt yok</p>
        ) : (
          <div style={{ fontSize: 11 }}>
            {customers.map((c) => {
              const talepler = Array.isArray(c.talepler) ? (c.talepler as TalepLike[]) : []
              return (
                <div key={c.id} style={{ marginBottom: 12, breakInside: 'avoid' }}>
                  <strong>{c.adSoyad}</strong>
                  {c.firmaAdi ? ` (${c.firmaAdi})` : ''} — {c.telefon}
                  {talepler.length === 0 ? (
                    <div className="text-muted">Talep yok</div>
                  ) : (
                    <ul className="mb-0 ps-3 mt-1" style={{ listStyle: 'disc' }}>
                      {talepler.map((t, i) => (
                        <li key={i}>{talepSatir(t)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
