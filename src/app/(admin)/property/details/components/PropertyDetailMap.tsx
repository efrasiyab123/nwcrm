'use client'
import dynamic from 'next/dynamic'
const Map = dynamic(() => import('./PropertyDetailMapLeaflet'), {
  ssr: false,
  loading: () => (
    <div className="bg-body-tertiary rounded p-4" role="status">
      Harita yükleniyor…
    </div>
  ),
})
export default function PropertyDetailMap(props: { lat: number; lng: number; title?: string }) {
  if (!Number.isFinite(props.lat) || !Number.isFinite(props.lng) || Math.abs(props.lat) > 90 || Math.abs(props.lng) > 180)
    return <p>Konum bilgisi geçersiz.</p>
  return <Map {...props} />
}
