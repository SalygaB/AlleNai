"use client"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { X } from "lucide-react"

interface LocationConfirmDialogProps {
  isOpen: boolean
  locationName?: string
  coordinates: { lat: number; lng: number }
  onConfirm: () => void
  onCancel: () => void
}

export function LocationConfirmDialog({
  isOpen,
  locationName,
  coordinates,
  onConfirm,
  onCancel,
}: LocationConfirmDialogProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur flex items-center justify-center z-50 p-4">
      <Card className="max-w-md w-full bg-zinc-950 border-zinc-800 p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-zinc-100">Confirm Location</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onCancel}
            className="text-zinc-400 hover:text-zinc-100"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-zinc-400 text-sm mb-2">Location:</p>
            <p className="text-zinc-100 font-medium">
              {locationName || "Unknown Location"}
            </p>
          </div>

          <div>
            <p className="text-zinc-400 text-sm mb-2">Coordinates:</p>
            <p className="text-zinc-100 font-mono text-sm">
              {coordinates.lat.toFixed(4)}°N, {coordinates.lng.toFixed(4)}°E
            </p>
          </div>

          <div className="bg-zinc-900/50 p-3 rounded-lg">
            <p className="text-zinc-300 text-sm">
              Generate a random geography question about this location?
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              onClick={onConfirm}
              className="flex-1 bg-purple-600 hover:bg-purple-700"
            >
              Generate Question
            </Button>
            <Button
              onClick={onCancel}
              className="flex-1 bg-zinc-700 hover:bg-zinc-600"
            >
              Cancel
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
