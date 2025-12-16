"use client"

import { useEffect, useRef, useState } from 'react'

interface Map3DProps {
  onPolygonSelect: (polygon: { path: Array<{ lat: number; lng: number }> }) => void
  isDisabled?: boolean
}

export function Map3D({ onPolygonSelect, isDisabled = false }: Map3DProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const polygonRef = useRef<any>(null)
  const [isLoaded, setIsLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const currentPathRef = useRef<Array<{ lat: number; lng: number }>>([])
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || !mapContainerRef.current) return

    const initMap = async () => {
      try {
        const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "AIzaSyCkkQXA08H7TVExJ7U54lN5ukVQ5yTp9eg"
        
        // Load Google Maps script if not already loaded
        if (!(window as any).google?.maps) {
          const script = document.createElement('script')
          script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&loading=async`
          script.async = true
          script.defer = true
          
          await new Promise<void>((resolve, reject) => {
            script.onload = () => resolve()
            script.onerror = () => reject(new Error('Failed to load Google Maps'))
            document.head.appendChild(script)
          })
        }

        // Wait a bit for the library to be ready
        await new Promise(resolve => setTimeout(resolve, 100))

        const { Map3DElement, MapMode, Polygon3DInteractiveElement } = await (window as any).google.maps.importLibrary('maps3d')
        
        const map = new Map3DElement({
          center: { lat: 40.6842, lng: -74.0019, altitude: 1000 },
          heading: 340,
          tilt: 70,
          mode: MapMode.HYBRID,
          gestureHandling: 'COOPERATIVE',
        })
        
        mapContainerRef.current!.appendChild(map)
        mapRef.current = map

        const handleMapClick = (event: any) => {
          if (isDisabled) return
          
          const latLng = event.detail?.latLng
          if (!latLng) return
          
          const lat = latLng.lat()
          const lng = latLng.lng()
          
          // Check for double-click (finish polygon)
          if (clickTimeoutRef.current) {
            clearTimeout(clickTimeoutRef.current)
            clickTimeoutRef.current = null
            
            // Double click detected - finish polygon
            if (isDrawing && currentPathRef.current.length >= 3) {
              const closedPath = [...currentPathRef.current, currentPathRef.current[0]]
              if (polygonRef.current) {
                polygonRef.current.path = closedPath
              }
              onPolygonSelect({ path: currentPathRef.current })
              setIsDrawing(false)
              currentPathRef.current = []
              if (polygonRef.current) {
                polygonRef.current = null
              }
            }
            return
          }
          
          // Single click - add point
          if (!isDrawing) {
            // Start new polygon
            setIsDrawing(true)
            currentPathRef.current = [{ lat, lng }]
            
            const polygonOptions = {
              strokeColor: '#0000ff80',
              strokeWidth: 8,
              fillColor: '#ff000080',
              drawsOccludedSegments: false,
            }
            
            polygonRef.current = new Polygon3DInteractiveElement(polygonOptions)
            polygonRef.current.path = [{ lat, lng }]
            map.append(polygonRef.current)
            
            // Handle polygon click to finalize
            polygonRef.current.addEventListener('gmp-click', (polygonEvent: any) => {
              if (isDisabled || !isDrawing) return
              
              if (currentPathRef.current.length >= 3) {
                const closedPath = [...currentPathRef.current, currentPathRef.current[0]]
                polygonRef.current.path = closedPath
                onPolygonSelect({ path: currentPathRef.current })
                setIsDrawing(false)
                currentPathRef.current = []
                polygonRef.current = null
              }
            })
          } else {
            // Add point to existing polygon
            currentPathRef.current.push({ lat, lng })
            if (polygonRef.current) {
              const tempPath = [...currentPathRef.current]
              polygonRef.current.path = tempPath
            }
          }
          
          // Set timeout for double-click detection
          clickTimeoutRef.current = setTimeout(() => {
            clickTimeoutRef.current = null
          }, 300)
        }

        map.addEventListener('gmp-click', handleMapClick)

        setIsLoaded(true)
      } catch (error) {
        console.error('Error initializing 3D map:', error)
        setLoadError(error instanceof Error ? error.message : 'Failed to load map')
      }
    }

    initMap()

    return () => {
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current)
      }
      if (mapRef.current && mapContainerRef.current && mapContainerRef.current.contains(mapRef.current)) {
        try {
          mapContainerRef.current.removeChild(mapRef.current)
        } catch (e) {
          console.error('Error cleaning up map:', e)
        }
      }
    }
  }, [onPolygonSelect, isDisabled])

  if (loadError) {
    return (
      <div className="w-full h-full bg-zinc-900 rounded-lg border-2 border-zinc-700 flex items-center justify-center">
        <p className="text-zinc-400">Error loading map: {loadError}</p>
      </div>
    )
  }

  if (!isLoaded) {
    return (
      <div className="w-full h-full bg-zinc-900 rounded-lg border-2 border-zinc-700 flex items-center justify-center">
        <p className="text-zinc-400">Loading 3D map...</p>
      </div>
    )
  }

  return (
    <div className="w-full h-full relative">
      <div ref={mapContainerRef} className="w-full h-full rounded-lg overflow-hidden border-2 border-zinc-700" />
      {isDrawing && (
        <div className="absolute top-4 left-4 bg-black/80 backdrop-blur px-4 py-2 rounded-lg border border-zinc-700 z-10">
          <p className="text-sm text-zinc-300">
            Drawing polygon... Click to add points ({currentPathRef.current.length}). Click polygon or double-click to finish.
          </p>
        </div>
      )}
    </div>
  )
}
