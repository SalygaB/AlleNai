"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { X, Send, CheckCircle2, XCircle, SkipForward, Lightbulb, MessageSquare, MessageSquareOff } from "lucide-react"
import { Question, QUESTIONS, QuestionsByCategory, getQuestions } from "@/lib/questions"
import { QuizState, getProgress, isQuizComplete } from "@/lib/quiz-state"

interface QuizInterfaceProps {
  category: string
  quizState: QuizState
  onAnswerSubmit: (answer: string) => Promise<{ isCorrect: boolean; correctAnswer: string; explanation?: string }>
  onNext: () => void
  onClose: () => void
  onSkip?: () => void
  controlsLocked?: boolean
  showExplanations?: boolean
  customQuestions?: Question[]
  loadedQuestions?: QuestionsByCategory
  answeredQuestions?: Set<string>
  onToggleChatbot?: (visible: boolean) => void
}

export function QuizInterface({ category, quizState, onAnswerSubmit, onNext, onClose, onSkip, controlsLocked = false, showExplanations = false, customQuestions, loadedQuestions, answeredQuestions = new Set(), onToggleChatbot }: QuizInterfaceProps) {
  const [currentAnswer, setCurrentAnswer] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [lastResult, setLastResult] = useState<{ isCorrect: boolean; userAnswer: string; correctAnswer: string; explanation?: string } | null>(null)
  const [waitingForNext, setWaitingForNext] = useState(false)
  const [requestingExplanation, setRequestingExplanation] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [submitLocked, setSubmitLocked] = useState(true)
  const [chatbotVisible, setChatbotVisible] = useState(true)
  const lockTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Support API-generated questions and custom categories
  const useAPI = quizState.usingAPI || category === "random" || category.startsWith("custom_")
  
  // Get all questions
  const allQuestions = useAPI && quizState.apiGeneratedQuestions
    ? quizState.apiGeneratedQuestions
    : category.startsWith("custom_") && customQuestions
    ? customQuestions
    : (loadedQuestions?.[category] || getQuestions(category) || [])
  
  // Filter out answered questions for non-API modes and map with original indices
  // Use question text as key for better tracking after shuffling
  const availableQuestions = useAPI
    ? allQuestions.map((q, idx) => ({ question: q, originalIndex: idx }))
    : allQuestions
        .map((q, idx) => ({ question: q, originalIndex: idx }))
        .filter((item) => {
          // Use question text as key for more reliable tracking
          const questionKey = `${category}_${item.question.question}`
          const indexKey = `${category}_${item.originalIndex}`
          // Check both keys for backward compatibility
          return !answeredQuestions.has(questionKey) && !answeredQuestions.has(indexKey)
        })
  
  // Shuffle available questions to avoid predictable order
  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    return shuffled
  }
  
  const shuffledQuestions = shuffleArray(availableQuestions)
  const questions = shuffledQuestions.map(item => item.question)
  const currentQuestion = shuffledQuestions[quizState.currentQuestionIndex]?.question || null
  const progress = getProgress(quizState, availableQuestions.length)
  const completed = isQuizComplete(quizState, availableQuestions.length)

  // Lock submit button for 3 seconds when question changes
  useEffect(() => {
    setSubmitLocked(true)
    if (lockTimeoutRef.current) {
      clearTimeout(lockTimeoutRef.current)
    }
    lockTimeoutRef.current = setTimeout(() => {
      setSubmitLocked(false)
    }, 3000)
    
    return () => {
      if (lockTimeoutRef.current) {
        clearTimeout(lockTimeoutRef.current)
      }
    }
  }, [quizState.currentQuestionIndex])

  if (!currentQuestion) {
    return (
      <div className="fixed inset-0 bg-black/90 backdrop-blur flex items-center justify-center z-50 p-4">
        <Card className="max-w-2xl w-full bg-zinc-950 border-zinc-800 p-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-zinc-100 mb-4">No more questions available</h2>
            <Button onClick={onClose} className="bg-purple-600 hover:bg-purple-700 h-12 text-base">
              Close
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  const handleRequestExplanation = async () => {
    if (!lastResult || lastResult.isCorrect || requestingExplanation) return
    
    setRequestingExplanation(true)
    try {
      const response = await fetch("/api/compare-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userAnswer: lastResult.userAnswer,
          correctAnswer: lastResult.correctAnswer,
          includeExplanation: true,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.explanation) {
          setLastResult({
            ...lastResult,
            explanation: data.explanation,
          })
        }
      }
    } catch (error) {
      console.error("Error requesting explanation:", error)
    } finally {
      setRequestingExplanation(false)
    }
  }

  const handleSubmit = async () => {
    if (!currentAnswer.trim() || isSubmitting || waitingForNext || submitLocked) return

    setIsSubmitting(true)
    try {
      const result = await onAnswerSubmit(currentAnswer)
      setLastResult({
        isCorrect: result.isCorrect,
        userAnswer: currentAnswer,
        correctAnswer: result.correctAnswer,
        explanation: result.explanation,
      })
      setCurrentAnswer("")
      setWaitingForNext(true)
    } catch (error) {
      console.error("Error submitting answer:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleNext = () => {
    setLastResult(null)
    setWaitingForNext(false)
    setShowHint(false)
    onNext()
  }

  if (completed) {
    const correctCount = quizState.answers.filter((a) => a.isCorrect).length
    const accuracy = (correctCount / questions.length) * 100

    return (
      <div className="fixed inset-0 bg-black/90 backdrop-blur flex items-center justify-center z-50 p-4">
        <Card className="max-w-2xl w-full bg-zinc-950 border-zinc-800 p-8">
          <div className="text-center mb-6">
            <h2 className="text-4xl font-bold text-zinc-100 mb-4">Quiz Complete!</h2>
            <div className="space-y-4">
              <div>
                <div className="text-6xl font-bold text-purple-400 mb-2">{quizState.score}</div>
                <div className="text-base text-zinc-500">Total Score</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-3xl font-bold text-green-400">{correctCount}/{questions.length}</div>
                  <div className="text-sm text-zinc-500">Correct</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-blue-400">{accuracy.toFixed(1)}%</div>
                  <div className="text-sm text-zinc-500">Accuracy</div>
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-yellow-400">{quizState.streak}</div>
                <div className="text-sm text-zinc-500">Best Streak</div>
              </div>
            </div>
          </div>
          <Button onClick={onClose} className="w-full bg-purple-600 hover:bg-purple-700 h-12 text-base">
            Close
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur flex items-center justify-center z-50 p-4">
      <Card className="max-w-3xl w-full bg-zinc-950 border-zinc-800 p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-2xl font-bold text-zinc-100">Question {quizState.currentQuestionIndex + 1} of ∞</h2>
            <div className="text-sm text-zinc-500 mt-1">Difficulty: {currentQuestion.difficulty}/5</div>
          </div>
          <div className="flex gap-2">
            {onToggleChatbot && (
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => {
                  const newVisibility = !chatbotVisible
                  setChatbotVisible(newVisibility)
                  onToggleChatbot(newVisibility)
                }} 
                className="text-zinc-400 hover:text-zinc-100"
                title={chatbotVisible ? "Hide Chatbot" : "Show Chatbot"}
              >
                {chatbotVisible ? <MessageSquareOff className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={onClose} className="text-zinc-400 hover:text-zinc-100">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        <div className="mb-4">
          <Progress value={progress} className="h-3" />
        </div>

        <div className="mb-6">
          {(() => {
            const questionIndex = quizState.currentQuestionIndex
            const colors = [
              "bg-purple-900/80 border-purple-500",
              "bg-blue-900/80 border-blue-500",
              "bg-green-900/80 border-green-500",
              "bg-yellow-900/80 border-yellow-500",
              "bg-red-900/80 border-red-500",
              "bg-cyan-900/80 border-cyan-500",
              "bg-pink-900/80 border-pink-500",
              "bg-orange-900/80 border-orange-500",
            ]
            const shapes = [
              "rounded-lg",
              "rounded-xl",
              "rounded-2xl",
              "rounded-3xl",
              "rounded-lg",
              "rounded-full",
              "rounded-t-3xl rounded-b-lg",
              "rounded-l-3xl rounded-r-lg",
            ]
            const colorIndex = questionIndex % colors.length
            const shapeIndex = questionIndex % shapes.length
            return (
              <div className={`${colors[colorIndex]} border-2 ${shapes[shapeIndex]} p-8 mb-4`}>
                <div className="text-2xl text-zinc-100 font-semibold mb-3">{currentQuestion.question}</div>
                {currentQuestion.requiresGraph && (
                  <div className="mb-3 p-3 bg-zinc-800/50 rounded-lg border border-zinc-600">
                    <div className="text-xs text-zinc-400 mb-1">Visual Aid:</div>
                    <div className="text-sm text-zinc-200 italic">This question may benefit from a graph, chart, or diagram</div>
                  </div>
                )}
                {currentQuestion.hint && (
                  <div className="mt-4">
                    {!showHint ? (
                      <Button
                        onClick={() => setShowHint(true)}
                        variant="outline"
                        size="sm"
                        className="bg-zinc-800/50 border-zinc-600 text-zinc-300 hover:bg-zinc-700"
                      >
                        <Lightbulb className="h-4 w-4 mr-2" />
                        Show Hint
                      </Button>
                    ) : (
                      <div className="p-3 bg-zinc-800/50 rounded-lg border border-zinc-600">
                        <div className="text-xs text-zinc-400 mb-1 flex items-center gap-2">
                          <Lightbulb className="h-3 w-3" />
                          Hint:
                        </div>
                        <div className="text-sm text-zinc-200 italic">{currentQuestion.hint}</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })()}

          {lastResult && (
            <div
              className={`mb-4 p-6 rounded-lg border-2 ${
                lastResult.isCorrect ? "bg-green-900/30 border-green-700" : "bg-red-900/30 border-red-700"
              }`}
            >
              <div className="flex items-start gap-3 mb-3">
                {lastResult.isCorrect ? (
                  <CheckCircle2 className="h-6 w-6 text-green-400 mt-1" />
                ) : (
                  <XCircle className="h-6 w-6 text-red-400 mt-1" />
                )}
                <div className="flex-1">
                  <div className={`text-lg font-bold mb-2 ${lastResult.isCorrect ? "text-green-400" : "text-red-400"}`}>
                    {lastResult.isCorrect ? "Correct!" : "Incorrect"}
                  </div>
                  <div className="text-sm text-zinc-300 mb-1">Your answer: {lastResult.userAnswer}</div>
                  <div className="text-base font-semibold text-cyan-400">Correct answer: {lastResult.correctAnswer}</div>
                  {lastResult.explanation && (
                    <div className="mt-3 p-3 bg-zinc-800/50 rounded-lg border border-zinc-700">
                      <div className="text-xs text-zinc-400 mb-1">Explanation:</div>
                      <div className="text-sm text-zinc-200">{lastResult.explanation}</div>
                    </div>
                  )}
                  {!lastResult.isCorrect && !lastResult.explanation && !showExplanations && (
                    <Button
                      onClick={handleRequestExplanation}
                      disabled={requestingExplanation}
                      className="mt-3 bg-cyan-600 hover:bg-cyan-700 text-white text-sm h-8"
                    >
                      {requestingExplanation ? "Requesting..." : "Request Explanation"}
                    </Button>
                  )}
                </div>
              </div>
              <Button
                onClick={handleNext}
                className="w-full bg-purple-600 hover:bg-purple-700 h-10 text-base font-semibold"
              >
                Next Question
              </Button>
            </div>
          )}

          {!waitingForNext && (
            <div className="flex gap-2">
              <Input
                value={currentAnswer}
                onChange={(e) => setCurrentAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !submitLocked) {
                    e.preventDefault()
                    handleSubmit().then(r => r)
                  } else if (e.key === "Enter") {
                    e.preventDefault()
                  }
                }}
                placeholder="Type your answer..."
                className="bg-zinc-900 border-zinc-700 text-zinc-100 text-base h-12"
                disabled={isSubmitting || controlsLocked}
              />
              <Button 
                onClick={handleSubmit} 
                disabled={isSubmitting || !currentAnswer.trim() || controlsLocked || submitLocked} 
                className="bg-purple-600 hover:bg-purple-700 h-12 px-6"
              >
                <Send className="h-5 w-5" />
              </Button>
              {onSkip && (
                <Button 
                  onClick={() => {
                    setShowHint(false)
                    onSkip()
                  }}
                  disabled={isSubmitting || controlsLocked}
                  variant="outline"
                  className="bg-zinc-800 border-zinc-600 text-zinc-300 hover:bg-zinc-700 h-12 px-4"
                >
                  <SkipForward className="h-5 w-5" />
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-between text-sm text-zinc-500">
          <div className="font-semibold">Score: {quizState.score}</div>
          <div className="font-semibold">Streak: {quizState.streak}</div>
        </div>
      </Card>
    </div>
  )
}

