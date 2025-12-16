"use client"

import { useEffect, useState } from 'react'

interface GoogleMapsLoaderProps {
  apiKey: string
  onLoad?: () => void
  onError?: (error: Error) => void
}

export function GoogleMapsLoader({ apiKey, onLoad, onError }: GoogleMapsLoaderProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [loadError, setLoadError] = useState<Error | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return

    if ((window as any).google?.maps) {
      setIsLoaded(true)
      onLoad?.()
      return
    }

    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&loading=async`
    script.async = true
    script.defer = true

    script.onload = () => {
      setIsLoaded(true)
      onLoad?.()
    }

    script.onerror = () => {
      const error = new Error('Failed to load Google Maps script')
      setLoadError(error)
      onError?.(error)
    }

    document.head.appendChild(script)

    return () => {
      const existingScript = document.querySelector(`script[src*="maps.googleapis.com"]`)
      if (existingScript) {
        document.head.removeChild(existingScript)
      }
    }
  }, [apiKey, onLoad, onError])

  return { isLoaded, loadError }
}
