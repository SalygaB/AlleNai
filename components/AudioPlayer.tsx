"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Volume2, VolumeX } from "lucide-react"

export function AudioPlayer({ 
  muted, 
  onToggleMute,
  userInteracted 
}: { 
  muted: boolean
  onToggleMute: () => void
  userInteracted?: boolean
}) {
  const audioRefs = useRef<HTMLAudioElement[]>([])
  const [hasStarted, setHasStarted] = useState(false)

  useEffect(() => {
    const tracks = ["/1-01. Key.mp3", "/1-12. Dry Hands.mp3"]
    const audioElements: HTMLAudioElement[] = []

    tracks.forEach((src) => {
      const audio = new Audio(src)
      audio.volume = 0.15
      audio.loop = true
      
      // Add error handling for unsupported sources
      audio.addEventListener('error', (e) => {
        console.warn(`Audio file failed to load: ${src}`, e)
      })
      
      audioElements.push(audio)
    })

    audioRefs.current = audioElements

    return () => {
      audioElements.forEach((audio) => {
        audio.pause()
        audio.src = ""
      })
    }
  }, [])

  const handleToggleMute = async () => {
    if (!hasStarted && !muted) {
      try {
        await Promise.all(
          audioRefs.current.map((audio) => {
            if (audio.readyState >= 2) {
              return audio.play().catch((err) => {
                console.warn("Error playing audio:", err)
              })
            }
            return Promise.resolve()
          })
        )
        setHasStarted(true)
      } catch (error) {
        console.error("Error starting audio:", error)
      }
    }
    onToggleMute()
  }

  useEffect(() => {
    if (userInteracted && !hasStarted && !muted) {
      const startAudio = async () => {
        try {
          await Promise.all(
            audioRefs.current.map((audio) => {
              if (audio.readyState >= 2) {
                return audio.play().catch((err) => {
                  console.warn("Error playing audio:", err)
                })
              }
              return Promise.resolve()
            })
          )
          setHasStarted(true)
        } catch (error) {
          console.error("Error starting audio:", error)
        }
      }
      startAudio()
    }
  }, [userInteracted, hasStarted, muted])

  useEffect(() => {
    if (hasStarted) {
      audioRefs.current.forEach((audio) => {
        if (audio.readyState >= 2) {
          audio.muted = muted
          if (!muted && audio.paused) {
            audio.play().catch((err) => {
              console.warn("Error resuming audio:", err)
            })
          }
        }
      })
    }
  }, [muted, hasStarted])

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleToggleMute}
      className="bg-black/60 backdrop-blur border border-zinc-700"
      title={muted ? "Unmute" : "Mute"}
    >
      {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
    </Button>
  )
}

