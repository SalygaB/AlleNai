"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { X } from "lucide-react"

interface RememberGameProps {
  repeatCount: number
  onClose: () => void
  onComplete: () => void
}

export function RememberGame({ repeatCount, onClose, onComplete }: RememberGameProps) {
  const [sequence, setSequence] = useState<number[]>([])
  const [userSequence, setUserSequence] = useState<number[]>([])
  const [isShowing, setIsShowing] = useState(false)
  const [isGameOver, setIsGameOver] = useState(false)
  const [score, setScore] = useState(0)
  const [timeLeft, setTimeLeft] = useState(30)
  const [gridSize, setGridSize] = useState(3)
  const [showResult, setShowResult] = useState(false)
  const [lastResult, setLastResult] = useState<{ isCorrect: boolean; userSeq: number[]; correctSeq: number[] } | null>(null)
  const timerRef = useRef<number | null>(null)

  const enemies = 3 + repeatCount * 2
  const baseTime = 30
  const timeLimit = Math.max(10, baseTime - repeatCount * 2)
  
  const gridTiles = gridSize * gridSize

  useEffect(() => {
    startNewRound()
  }, [])

  useEffect(() => {
    if (!isShowing && !isGameOver && !showResult && timeLeft > 0) {
      timerRef.current = window.setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleGameOver()
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
      }
    }
  }, [isShowing, isGameOver, showResult, timeLeft])

  const startNewRound = () => {
    const newSequence: number[] = []
    const sequenceLength = gridSize // Sequence length matches grid size
    const currentGridTiles = gridSize * gridSize

    for (let i = 0; i < sequenceLength; i++) {
      newSequence.push(Math.floor(Math.random() * currentGridTiles) + 1)
    }

    setSequence(newSequence)
    setUserSequence([])
    setIsShowing(true)
    setShowResult(false)
    setLastResult(null)
    setTimeLeft(timeLimit)

    setTimeout(() => {
      setIsShowing(false)
    }, sequenceLength * 800)
  }

  const handleTileClick = (number: number) => {
    if (isShowing || isGameOver || showResult) return

    const newUserSequence = [...userSequence, number]
    setUserSequence(newUserSequence)

    if (newUserSequence.length === sequence.length) {
      checkSequence(newUserSequence)
    } else {
      const currentIndex = newUserSequence.length - 1
      if (newUserSequence[currentIndex] !== sequence[currentIndex]) {
        // Show result before game over
        setLastResult({
          isCorrect: false,
          userSeq: newUserSequence,
          correctSeq: sequence,
        })
        setShowResult(true)
      }
    }
  }

  const checkSequence = (userSeq: number[]) => {
    const isCorrect = userSeq.every((num, index) => num === sequence[index])

    // Show result before continuing or game over
    setLastResult({
      isCorrect,
      userSeq,
      correctSeq: sequence,
    })
    setShowResult(true)

    if (!isCorrect) {
      // Stop timer when showing result
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
  }

  const handleNext = () => {
    if (lastResult?.isCorrect) {
      setScore((prev) => {
        const newScore = prev + 1
        // Increase grid size by 1 for every 3 correct attempts
        const newGridSize = 3 + Math.floor(newScore / 3)
        setGridSize((currentGridSize) => Math.max(currentGridSize, newGridSize))
        return newScore
      })
      setShowResult(false)
      setLastResult(null)
      setTimeout(() => {
        startNewRound()
      }, 300)
    } else {
      handleGameOver()
    }
  }

  const handleGameOver = () => {
    setIsGameOver(true)
    if (timerRef.current) {
      clearInterval(timerRef.current)
    }
  }

  const handleRestart = () => {
    setSequence([])
    setUserSequence([])
    setIsShowing(false)
    setIsGameOver(false)
    setShowResult(false)
    setLastResult(null)
    setScore(0)
    setGridSize(3)
    setTimeLeft(timeLimit)
    startNewRound()
  }

  return (
    <div className="fixed inset-0 bg-black/95 backdrop-blur flex items-center justify-center z-50 p-4">
      <Card className="max-w-2xl w-full bg-zinc-950 border-zinc-800 p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-2xl font-bold text-zinc-100">Remember Game</h2>
            <div className="text-xs text-zinc-500 mt-1">
              Enemies: {enemies} | Time: {timeLeft}s | Score: {score}
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-zinc-400 hover:text-zinc-100">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {isGameOver ? (
          <div className="text-center py-12">
            <div className="text-4xl font-bold text-red-400 mb-4">Game Over</div>
            <div className="text-xl text-zinc-300 mb-6">Final Score: {score}</div>
            <div className="flex gap-4 justify-center">
              <Button onClick={handleRestart} className="bg-purple-600 hover:bg-purple-700">
                Restart
              </Button>
              <Button onClick={onComplete} className="bg-zinc-700 hover:bg-zinc-600">
                Complete
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-6">
              {isShowing ? (
                <div className="text-center py-8">
                  <div className="text-zinc-400 mb-4">Watch the sequence...</div>
                  <div className="flex justify-center gap-2">
                    {sequence.map((num, index) => (
                      <div
                        key={index}
                        className="w-16 h-16 bg-purple-600 rounded-lg flex items-center justify-center text-2xl font-bold text-white animate-pulse"
                      >
                        {num}
                      </div>
                    ))}
                  </div>
                </div>
              ) : showResult && lastResult ? (
                <div className="text-center py-8">
                  <div className={`text-2xl font-bold mb-4 ${lastResult.isCorrect ? "text-green-400" : "text-red-400"}`}>
                    {lastResult.isCorrect ? "Correct!" : "Incorrect"}
                  </div>
                  <div className="mb-6">
                    <div className="text-zinc-400 mb-2">Your sequence:</div>
                    <div className="flex justify-center gap-2 mb-4">
                      {lastResult.userSeq.map((num, index) => (
                        <div
                          key={index}
                          className={`w-12 h-12 rounded-lg flex items-center justify-center text-lg font-bold ${
                            lastResult.isCorrect ? "bg-green-600" : "bg-red-600"
                          } text-white`}
                        >
                          {num}
                        </div>
                      ))}
                    </div>
                    <div className="text-zinc-400 mb-2">Correct sequence:</div>
                    <div className="flex justify-center gap-2">
                      {lastResult.correctSeq.map((num, index) => (
                        <div
                          key={index}
                          className="w-12 h-12 bg-cyan-600 rounded-lg flex items-center justify-center text-lg font-bold text-white"
                        >
                          {num}
                        </div>
                      ))}
                    </div>
                  </div>
                  <Button
                    onClick={handleNext}
                    className={`${lastResult.isCorrect ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"} text-white px-6`}
                  >
                    {lastResult.isCorrect ? "Next Round" : "Game Over"}
                  </Button>
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="text-zinc-400 mb-4">Repeat the sequence</div>
                  <div 
                    className="grid gap-4 max-w-xs mx-auto"
                    style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: gridTiles }, (_, i) => i + 1).map((num) => (
                      <button
                        key={num}
                        onClick={() => handleTileClick(num)}
                        className="w-16 h-16 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center justify-center text-xl font-bold text-zinc-100 transition-colors"
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                  <div className="mt-4 text-sm text-zinc-500">
                    Your sequence: {userSequence.join(" - ") || "None"}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center text-xs text-zinc-500">
              <div>Round: {score + 1}</div>
              <div>Grid: {gridSize}x{gridSize} | Repeat Count: {repeatCount}</div>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}

