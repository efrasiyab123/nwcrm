'use client'

import dynamic from 'next/dynamic'

const PropertyMapOSM = dynamic(() => import('../add/components/PropertyMapOSM'), { ssr: false })

export type MapPoint = { id: string; title: string; latitude: number | null; longitude: number | null; href?: string }

/** Read-only map with one pin per record that has coordinates. */
export default function PropertyResultsMap({ points, height = 520 }: { points: MapPoint[]; height?: number }) {
  const located = points.filter((p) => p.latitude != null && p.longitude != null)
  if (!located.length) return <div className="alert alert-info mb-0">Haritada gösterilecek konum bilgisi olan kayıt yok. Konum, kayıt formundaki haritadan seçilir.</div>
  return (
    <>
      <PropertyMapOSM center={{ lat: located[0].latitude!, lng: located[0].longitude! }} markerPosition={null} onMapClick={() => {}} properties={located} fitToProperties height={height} />
      {located.length < points.length && <div className="text-muted small mt-2">{points.length - located.length} kaydın konumu girilmediği için haritada yok.</div>}
    </>
  )
}
