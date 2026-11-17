import Link from 'next/link'
import { propertyListQuery } from '@/lib/property-list-where'

type Raw = Record<string, string | string[] | undefined>

/** Page links that keep the current filters. */
export default function PropertyPagination({ basePath, raw, page, totalPages, total }: { basePath: string; raw: Raw; page: number; totalPages: number; total: number }) {
  if (totalPages <= 1) return <div className="text-muted small p-3">{total.toLocaleString('tr-TR')} ilan</div>
  const pages = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, totalPages])].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b)
  const href = (n: number) => `${basePath}${propertyListQuery(raw, { page: n > 1 ? String(n) : null })}`
  return (
    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3">
      <span className="text-muted small">
        {total.toLocaleString('tr-TR')} ilan · sayfa {page} / {totalPages}
      </span>
      <nav aria-label="Sayfa gezintisi">
        <ul className="pagination mb-0">
          <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}>
            {page <= 1 ? <span className="page-link">Önceki</span> : <Link className="page-link" href={href(page - 1)}>Önceki</Link>}
          </li>
          {pages.flatMap((n, i) => [
            ...(i > 0 && n - pages[i - 1] > 1 ? [<li key={`gap-${n}`} className="page-item disabled"><span className="page-link">…</span></li>] : []),
            <li key={n} className={`page-item ${n === page ? 'active' : ''}`}>
              {n === page ? <span className="page-link">{n}</span> : <Link className="page-link" href={href(n)}>{n}</Link>}
            </li>,
          ])}
          <li className={`page-item ${page >= totalPages ? 'disabled' : ''}`}>
            {page >= totalPages ? <span className="page-link">Sonraki</span> : <Link className="page-link" href={href(page + 1)}>Sonraki</Link>}
          </li>
        </ul>
      </nav>
    </div>
  )
}
