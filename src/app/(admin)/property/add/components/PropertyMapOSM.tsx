'use client'

import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, useMapEvents, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap()
  useEffect(() => {
    map.setView([lat, lng], map.getZoom())
  }, [lat, lng, map])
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
        <MapClickHandler onMapClick={onMapClick} />
        {markerPosition && <Recenter lat={markerPosition.lat} lng={markerPosition.lng} />}
        {markerPosition && (
          <Marker position={[markerPosition.lat, markerPosition.lng]} icon={defaultIcon}>
            <Popup>Seçilen konum</Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  )
}
