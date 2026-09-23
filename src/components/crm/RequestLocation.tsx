'use client'
import dynamic from 'next/dynamic'
import { hasCoordinates } from '@/lib/geo'
const Map = dynamic(() => import('@/app/(admin)/property/add/components/PropertyMapOSM'), { ssr: false })
export default function RequestLocation({ lat, lng, radiusKm }: { lat: unknown; lng: unknown; radiusKm: unknown }) {
  if (!hasCoordinates(lat, lng)) return null
  const position = { lat: lat as number, lng: lng as number }
  const radius = typeof radiusKm === 'number' && radiusKm > 0 ? radiusKm : 5
  return (
    <div className="mt-3">
      <p className="small text-muted">Seçilen arama bölgesi · {radius} km yarıçap</p>
      <Map center={position} markerPosition={position} radiusKm={radius} onMapClick={() => {}} height={240} />
    </div>
  )
}
