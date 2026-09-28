'use client'
import { useEffect, useRef } from 'react'
import 'leaflet/dist/leaflet.css'
import type { WorkProperty } from './AssistantWorkbench'
export default function AssistantMap({ properties }: { properties: WorkProperty[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let cancelled = false
    let map: import('leaflet').Map | undefined
    void import('leaflet').then((L) => {
      if (cancelled || !ref.current) return
      map = L.map(ref.current).setView([38.9, 35.2], 6)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map)
      const points: [number, number][] = []
      for (const p of properties) {
        if (p.latitude == null || p.longitude == null || Math.abs(p.latitude) > 90 || Math.abs(p.longitude) > 180) continue
        const pos: [number, number] = [p.latitude, p.longitude]
        points.push(pos)
        const a = document.createElement('a')
        a.href = '/property/details/' + encodeURIComponent(p.id)
        a.textContent = p.title
        L.circleMarker(pos, { radius: 9, color: '#1683ff' }).addTo(map).bindPopup(a)
      }
      if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [25, 25], maxZoom: 14 })
    })
    return () => {
      cancelled = true
      map?.remove()
    }
  }, [properties])
  return (
    <>
      <div ref={ref} style={{ height: 340, borderRadius: 12 }} />
      <small>Yalnızca koordinatı kayıtlı ilanlar gösterilir.</small>
    </>
  )
}
