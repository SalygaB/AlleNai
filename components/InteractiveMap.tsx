"use client"

import { useJsApiLoader, GoogleMap, useGoogleMap } from '@react-google-maps/api'
import { useMemo, useRef, useEffect } from 'react'

const libraries: ("places" | "drawing" | "geometry" | "visualization")[] = ['places']

const DEFAULT_API_KEY = "AIzaSyCkkQXA08H7TVExJ7U54lN5ukVQ5yTp9eg"

interface InteractiveMapProps {
  onMapClick: (lat: number, lng: number) => void
  isDisabled?: boolean
}

function MapContent({ onMapClick, isDisabled }: { onMapClick: (lat: number, lng: number) => void; isDisabled: boolean }) {
  const map = useGoogleMap()
  const markersRef = useRef<any[]>([])

  useEffect(() => {
    if (!map) return

    const handleClick = async (e: google.maps.MapMouseEvent) => {
      if (isDisabled || !e.latLng) return
      
      const lat = e.latLng.lat()
      const lng = e.latLng.lng()

      try {
        const googleMaps = (window as any).google?.maps
        if (googleMaps) {
          if (googleMaps.Marker3DElement) {
            const Marker3DElement = googleMaps.Marker3DElement
            const marker = new Marker3DElement({
              position: { lat, lng },
              altitudeMode: "ABSOLUTE",
              extruded: true,
              label: "Location",
            })
            
            if (map && typeof (map as any).append === 'function') {
              ;(map as any).append(marker)
              markersRef.current.push(marker)
            } else {
              console.warn("Map.append() not available. Using fallback marker.")
              const marker2D = new google.maps.Marker({
                position: { lat, lng },
                map: map,
                title: "Location",
              })
              markersRef.current.push(marker2D)
            }
          } else {
            const marker2D = new google.maps.Marker({
              position: { lat, lng },
              map: map,
              title: "Location",
            })
            markersRef.current.push(marker2D)
          }
        }
      } catch (error) {
        console.error("Error adding marker:", error)
        try {
          const marker2D = new google.maps.Marker({
            position: { lat, lng },
            map: map,
            title: "Location",
          })
          markersRef.current.push(marker2D)
        } catch (e) {
          console.error("Error adding fallback marker:", e)
        }
      }

      onMapClick(lat, lng)
    }

    const listener = map.addListener('click', handleClick)

    return () => {
      if (listener) {
        google.maps.event.removeListener(listener)
      }
      markersRef.current.forEach(marker => {
        try {
          if (marker) {
            if (typeof marker.remove === 'function') {
              marker.remove()
            } else if (marker.setMap) {
              marker.setMap(null)
            }
          }
        } catch (e) {
          console.error("Error removing marker:", e)
        }
      })
      markersRef.current = []
    }
  }, [map, onMapClick, isDisabled])

  return null
}

export function InteractiveMap({ onMapClick, isDisabled = false }: InteractiveMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || DEFAULT_API_KEY

  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: apiKey,
    libraries,
  })

  const center = useMemo(() => ({ lat: 20, lng: 0 }), [])

  const mapOptions = useMemo(
    () => ({
      disableDefaultUI: false,
      clickableIcons: false,
      zoomControl: true,
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: false,
      mapId: process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID',
      styles: [
        {
          featureType: 'all',
          elementType: 'geometry',
          stylers: [{ saturation: -100 }],
        },
        {
          featureType: 'water',
          elementType: 'geometry',
          stylers: [{ color: '#1e293b' }],
        },
      ],
    }),
    []
  )

  if (loadError) {
    return (
      <div className="w-full h-[400px] bg-zinc-900 rounded-lg border-2 border-zinc-700 flex items-center justify-center">
        <p className="text-zinc-400">Error loading map. Please check your API key.</p>
      </div>
    )
  }

  if (!isLoaded) {
    return (
      <div className="w-full h-[400px] bg-zinc-900 rounded-lg border-2 border-zinc-700 flex items-center justify-center">
        <p className="text-zinc-400">Loading map...</p>
      </div>
    )
  }

  return (
    <div className="w-full h-[400px] rounded-lg overflow-hidden border-2 border-zinc-700">
      <GoogleMap
        mapContainerStyle={{ width: '100%', height: '100%' }}
        center={center}
        zoom={2}
        options={mapOptions}
      >
        <MapContent onMapClick={onMapClick} isDisabled={isDisabled} />
      </GoogleMap>
    </div>
  )
}
