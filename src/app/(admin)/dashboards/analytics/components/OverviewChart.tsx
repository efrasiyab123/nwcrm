'use client'
import { useId, useState } from 'react'
import styles from './PersonalDashboard.module.css'
export type ActivityPoint = { label: string; listings: number | null; customers: number | null }
export default function OverviewChart({ points }: { points: ActivityPoint[] }) {
  const uid = useId().replace(/:/g, '')
  const [months, setMonths] = useState(6)
  const [selected, setSelected] = useState<number | null>(null)
  const [hiddenSeries, setHiddenSeries] = useState<string[]>([])
  const rows = points.slice(-months)
  const max = Math.max(
    4,
    ...rows.flatMap((p) => [hiddenSeries.includes('listings') ? 0 : p.listings || 0, hiddenSeries.includes('customers') ? 0 : p.customers || 0]),
  )
  const ceiling = Math.ceil(max / 4) * 4
  const x = (i: number) => 44 + (i * 620) / Math.max(1, rows.length - 1)
  const y = (v: number) => 206 - (v / ceiling) * 170
  const series = [
    { key: 'listings' as const, label: 'Yeni ilan', color: '#007aff' },
    { key: 'customers' as const, label: 'Yeni müşteri', color: '#af52de' },
  ].filter((s) => rows.some((p) => p[s.key] !== null))
  const visibleSeries = series.filter((s) => !hiddenSeries.includes(s.key))
  const active = selected === null ? null : rows[selected]
  return (
    <>
      <div className={styles.chartTop}>
        <div className={styles.legend}>
          {series.map((s) => (
            <button
              type="button"
              key={s.key}
              aria-pressed={!hiddenSeries.includes(s.key)}
              aria-label={`${s.label} serisini göster veya gizle`}
              onClick={() =>
                setHiddenSeries((current) =>
                  current.includes(s.key) ? current.filter((k) => k !== s.key) : visibleSeries.length > 1 ? [...current, s.key] : current,
                )
              }>
              <i style={{ background: s.color }} />
              {s.label} <strong>{active ? active[s.key] : rows.reduce((n, p) => n + (p[s.key] || 0), 0)}</strong>
            </button>
          ))}
        </div>
        <div className={styles.segment} aria-label="Grafik dönemi">
          {[3, 6].map((n) => (
            <button
              type="button"
              aria-pressed={months === n}
              key={n}
              onClick={() => {
                setMonths(n)
                setSelected(null)
              }}>
              {n} ay
            </button>
          ))}
        </div>
      </div>
      <svg
        className={styles.chart}
        viewBox="0 0 700 248"
        role="img"
        aria-label={`Son ${months} ayda eklenen ilan ve müşteriler. Ayrıntılar ay düğmelerinde ve veri tablosunda.`}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity=".17" />
              <stop offset="100%" stopColor={s.color} stopOpacity=".01" />
            </linearGradient>
          ))}
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line x1="44" x2="664" y1={y((ceiling * i) / 4)} y2={y((ceiling * i) / 4)} stroke="currentColor" opacity=".08" />
            <text x="29" y={y((ceiling * i) / 4) + 4} textAnchor="end" className={styles.axis}>
              {(ceiling * i) / 4}
            </text>
          </g>
        ))}
        {visibleSeries.map((s) => {
          const line = rows.map((p, i) => `${x(i)},${y(p[s.key] || 0)}`).join(' ')
          return (
            <g key={s.key}>
              <polygon points={`44,206 ${line} 664,206`} fill={`url(#${uid}-${s.key})`} />
              <polyline points={line} fill="none" stroke={s.color} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
              {rows.map((p, i) => (
                <circle key={i} cx={x(i)} cy={y(p[s.key] || 0)} r={selected === i ? 5 : 3.5} fill={s.color}>
                  <title>
                    {p.label}: {p[s.key]} {s.label.toLocaleLowerCase('tr-TR')}
                  </title>
                </circle>
              ))}
            </g>
          )
        })}
        {rows.map((p, i) => (
          <text key={p.label} x={x(i)} y="238" textAnchor="middle" className={styles.axis}>
            {p.label}
          </text>
        ))}
      </svg>
      <div className={styles.chartFoot}>
        <span aria-live="polite">{active ? `${active.label} ayı seçili` : `Son ${months} ay · Eklenme tarihine göre · İçe aktarılanlar dahil`}</span>
        <div className={styles.months}>
          {rows.map((p, i) => (
            <button
              key={p.label}
              aria-label={`${p.label} verilerini göster`}
              aria-pressed={selected === i}
              onClick={() => setSelected(selected === i ? null : i)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <details className={styles.chartData}>
        <summary>Veri tablosu</summary>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Ay</th>
              {series.map((s) => (
                <th key={s.key}>{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.label}>
                <td>{p.label}</td>
                {series.map((s) => (
                  <td key={s.key}>{p[s.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  )
}
