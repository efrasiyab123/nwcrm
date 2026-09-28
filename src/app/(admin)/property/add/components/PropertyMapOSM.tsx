'use client'

import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, useMapEvents, Circle, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

function Recenter({ lat, lng, radiusKm }: { lat: number; lng: number; radiusKm?: number }) {
  const map = useMap()
  useEffect(() => {
    map.invalidateSize()
    // Circle.getBounds requires a mounted layer. Calculate bounds from the coordinate instead.
    if (radiusKm && radiusKm > 0) map.fitBounds(L.latLng(lat, lng).toBounds(radiusKm * 2000), { padding: [20, 20] })
    else map.setView([lat, lng], map.getZoom())
  }, [lat, lng, radiusKm, map])
  return null
}

const defaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
})

type Position = { lat: number; lng: number }

type PropertyMapOSMProps = {
  center: Position
  markerPosition: Position | null
  onMapClick: (lat: number, lng: number) => void
  properties?: Array<{ id: string; title: string; latitude: number | null; longitude: number | null }>
  radiusKm?: number
  height?: number
  className?: string
}

function MapClickHandler({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

export default function PropertyMapOSM({
  center,
  markerPosition,
  onMapClick,
  radiusKm,
  properties = [],
  height = 260,
  className = '',
}: PropertyMapOSMProps) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return (
      <div className={className} style={{ height, background: 'rgba(0,0,0,0.04)', borderRadius: 8 }} />
    )
  }

  return (
    <div className={className} style={{ height, borderRadius: 8, overflow: 'hidden' }}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={14}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {properties.filter(p => p.latitude != null && p.longitude != null).map(p => <Marker key={p.id} position={[p.latitude!, p.longitude!]} icon={defaultIcon}><Popup><a href={`/property/details/${p.id}`} target="_blank" rel="noopener noreferrer">{p.title}</a></Popup></Marker>)}
        <MapClickHandler onMapClick={onMapClick} />
        <Recenter lat={center.lat} lng={center.lng} radiusKm={markerPosition ? radiusKm : undefined} />
        {markerPosition && radiusKm && radiusKm > 0 && <Circle center={[markerPosition.lat, markerPosition.lng]} radius={radiusKm * 1000} pathOptions={{ color: "#007aff", fillOpacity: 0.12 }}><Popup>{radiusKm} km yarıçapındaki arama bölgesi</Popup></Circle>}
        {markerPosition && (
          <Marker position={[markerPosition.lat, markerPosition.lng]} icon={defaultIcon}>
            <Popup>Seçilen konum</Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  )
}
