"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Send, Skull } from "lucide-react"
import { QuizInterface } from "@/components/QuizInterface"
import { RememberGame } from "@/components/RememberGame"
import { AudioPlayer } from "@/components/AudioPlayer"
import { ThemeToggle } from "@/components/ThemeToggle"
import { CustomQuestionModal } from "@/components/CustomQuestionModal"
import { CategoryManagementModal } from "@/components/CategoryManagementModal"
import { Map3D } from "@/components/Map3D"
import { LocationConfirmDialog } from "@/components/LocationConfirmDialog"
import { useTheme } from "next-themes"
import { QUESTIONS, CATEGORIES, Question, QuestionsByCategory, getCategoryName, getQuestions, CategoryConfig } from "@/lib/questions"
import { QuizState, createInitialQuizState, isQuizComplete } from "@/lib/quiz-state"
import { isGreeting } from "@/lib/greetings"
import { getRandomRudeResponse } from "@/lib/rude-responses"
import { loadQuestionsFromCSV } from "@/lib/load-questions"

interface ChatMessage {
  id: number
  text: string
  sender: "user" | "ai"
  timestamp: Date
}

interface PetStats {
  health: number
  mood: number
  hunger: number
  water: number
  quizScore: number
  accuracy: number
  streak: number
  level: number
}

interface AILifeRecord {
  id: string
  name: string
  birthTime: number
  deathTime: number
  lifetime: { days: number; hours: number; minutes: number; seconds: number }
  finalStats: PetStats
  summary: string
}

export default function QuizChatbotPage() {
  const { theme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [stats, setStats] = useState<PetStats>({
    health: 100,
    mood: 100,
    hunger: 100,
    water: 100,
    quizScore: 0,
    accuracy: 0,
    streak: 0,
    level: 1,
  })
  const [statChanges, setStatChanges] = useState<{ stat: string; change: number; isPositive: boolean } | null>(null)
  const [showStatChange, setShowStatChange] = useState(false)
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState("")
  const [isAlive, setIsAlive] = useState(true)
  const [birthTime] = useState(Date.now())
  const [deathTime, setDeathTime] = useState<number | null>(null)
  const [soundMuted, setSoundMuted] = useState(false)
  const [petMood, setPetMood] = useState<"happy" | "neutral" | "sad" | "dead">("happy")
  const [quizState, setQuizState] = useState<QuizState>(createInitialQuizState())
  const [showRememberGame, setShowRememberGame] = useState(false)
  const [rememberGameRepeatCount, setRememberGameRepeatCount] = useState(0)
  const [hasUserInteracted, setHasUserInteracted] = useState(false)
  const [showMathPunishment, setShowMathPunishment] = useState(false)
  const [controlsLocked, setControlsLocked] = useState(false)
  const [leaderboard, setLeaderboard] = useState<AILifeRecord[]>([])
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [sortBy, setSortBy] = useState<"lifetime" | "quizScore" | "accuracy" | "level" | "name">("lifetime")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc")
  const [petName, setPetName] = useState("")
  const [showNameInput, setShowNameInput] = useState(false)
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<string>>(new Set())
  const [customQuestion, setCustomQuestion] = useState("")
  const [showExplanations, setShowExplanations] = useState(false)
  const [useBrandNewAPIQuestions, setUseBrandNewAPIQuestions] = useState(false)
  const [killStreak, setKillStreak] = useState(0)
  const [customCategories, setCustomCategories] = useState<Record<string, Question[]>>({})
  const [customCategoryList, setCustomCategoryList] = useState("")
  const [loadedQuestions, setLoadedQuestions] = useState<QuestionsByCategory>(QUESTIONS)
  const [questionStats, setQuestionStats] = useState<Record<string, { correct: number; incorrect: number }>>({})
  const [showCustomQuestionModal, setShowCustomQuestionModal] = useState(false)
  const [showCategoryManagementModal, setShowCategoryManagementModal] = useState(false)
  const [managedCategories, setManagedCategories] = useState<CategoryConfig[]>(CATEGORIES)
  const [activeCategories, setActiveCategories] = useState<Set<string>>(new Set(CATEGORIES.map(c => c.id)))
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [currentQuizAttemptId, setCurrentQuizAttemptId] = useState<number | null>(null)
  const [quizStartTime, setQuizStartTime] = useState<number | null>(null)
  const [chatbotVisibleDuringQuiz, setChatbotVisibleDuringQuiz] = useState(true)
  const [showLocationConfirm, setShowLocationConfirm] = useState(false)
  const [pendingLocation, setPendingLocation] = useState<{ lat: number; lng: number; locationName?: string } | null>(null)
  const mathPunishmentAudioRef = useRef<HTMLAudioElement | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)
    
    // Initialize session
    const initSession = async () => {
      try {
        const savedSessionId = localStorage.getItem("sessionId")
        const response = await fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "session",
            data: { sessionId: savedSessionId },
          }),
        })
        if (response.ok) {
          const data = await response.json()
          const newSessionId = data.sessionId
          setSessionId(newSessionId)
          localStorage.setItem("sessionId", newSessionId)
        }
      } catch (error) {
        console.error("Error initializing session:", error)
      }
    }
    initSession()
    
    // Load leaderboard from localStorage
    const saved = localStorage.getItem("aiLivesLeaderboard")
    if (saved) {
      try {
        const data = JSON.parse(saved)
        setLeaderboard(data)
        // Calculate kill streak
        let streak = 0
        for (let i = data.length - 1; i >= 0; i--) {
          if (data[i].finalStats.health <= 0 || data[i].finalStats.water <= 0) {
            streak++
          } else {
            break
          }
        }
        setKillStreak(streak)
      } catch (e) {
        console.error("Error loading leaderboard:", e)
      }
    }
    // Load custom categories
    const savedCategories = localStorage.getItem("customCategories")
    if (savedCategories) {
      try {
        setCustomCategories(JSON.parse(savedCategories))
      } catch (e) {
        console.error("Error loading custom categories:", e)
      }
    }
    
    // Load active categories
    const savedActiveCategories = localStorage.getItem("activeCategories")
    if (savedActiveCategories) {
      try {
        const activeArray = JSON.parse(savedActiveCategories) as string[]
        setActiveCategories(new Set(activeArray))
      } catch (e) {
        console.error("Error loading active categories:", e)
      }
    }
    
    // Load managed categories
    const savedManagedCategories = localStorage.getItem("managedCategories")
    if (savedManagedCategories) {
      try {
        setManagedCategories(JSON.parse(savedManagedCategories))
      } catch (e) {
        console.error("Error loading managed categories:", e)
      }
    }
    
    // Load question statistics
    const savedStats = localStorage.getItem("questionStats")
    if (savedStats) {
      try {
        setQuestionStats(JSON.parse(savedStats))
      } catch (e) {
        console.error("Error loading question stats:", e)
      }
    }
    
    // Load questions from CSV
    loadQuestionsFromCSV().then((questions) => {
      if (Object.keys(questions).length > 0) {
        // Check for custom questions in localStorage and merge
        const savedCustomQuestions = localStorage.getItem("customQuestions")
        if (savedCustomQuestions) {
          try {
            const customQuestions = JSON.parse(savedCustomQuestions) as QuestionsByCategory
            // Merge: custom questions override CSV questions
            const merged: QuestionsByCategory = { ...questions }
            for (const category in customQuestions) {
              merged[category] = customQuestions[category] || questions[category] || []
            }
            setLoadedQuestions(merged)
          } catch (e) {
            console.error("Error loading custom questions:", e)
            setLoadedQuestions(questions)
          }
        } else {
          setLoadedQuestions(questions)
        }
      }
    }).catch((e) => {
      console.error("Error loading questions from CSV, using default:", e)
    })
  }, [])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [chatHistory])

  useEffect(() => {
    if (!isAlive) {
      setRememberGameRepeatCount(0)
      return
    }
  }, [isAlive])

  // Track quiz completion
  useEffect(() => {
    const checkQuizCompletion = async () => {
      if (!quizState.isActive || !sessionId || !currentQuizAttemptId) return
      
      // Check if quiz is complete (no more questions or user closed)
      const useAPI = useBrandNewAPIQuestions || quizState.category === "random" || quizState.category?.startsWith("custom_")
      const totalQuestions = useAPI && quizState.apiGeneratedQuestions
        ? quizState.apiGeneratedQuestions.length
        : quizState.category
        ? (loadedQuestions[quizState.category]?.length || 0)
        : 0
      
      const isComplete = quizState.currentQuestionIndex >= totalQuestions || 
                         quizState.answers.length >= totalQuestions
      
      if (isComplete && quizState.answers.length > 0) {
        const correctAnswers = quizState.answers.filter(a => a.isCorrect).length
        const maxStreak = Math.max(...quizState.answers.map((a, i) => {
          let streak = 0
          for (let j = i; j >= 0; j--) {
            if (quizState.answers[j]?.isCorrect) streak++
            else break
          }
          return streak
        }), 0)
        
        const score = (correctAnswers / quizState.answers.length) * 100
        
        try {
          await fetch("/api/track", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "quiz_complete",
              data: {
                attemptId: currentQuizAttemptId,
                totalQuestions: quizState.answers.length,
                correctAnswers,
                score,
                streak: quizState.streak,
                maxStreak,
              },
            }),
          })
          
          // Update performance metrics
          if (quizState.category) {
            await fetch("/api/track", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "performance",
                data: {
                  sessionId,
                  categoryName: quizState.category,
                  totalQuestions: quizState.answers.length,
                  correctAnswers,
                  averageScore: score / 100,
                  averageDifficulty: quizState.answers.reduce((sum, a, i) => {
                    const q = useAPI && quizState.apiGeneratedQuestions
                      ? quizState.apiGeneratedQuestions[i]
                      : (quizState.category ? loadedQuestions[quizState.category]?.[i] : undefined)
                    return sum + (q?.difficulty || 5)
                  }, 0) / quizState.answers.length,
                  bestStreak: maxStreak,
                },
              }),
            }).catch(console.error)
          }
        } catch (error) {
          console.error("Error tracking quiz completion:", error)
        }
        
        setCurrentQuizAttemptId(null)
        setQuizStartTime(null)
      }
    }
    
    checkQuizCompletion()
  }, [quizState.isActive, quizState.currentQuestionIndex, quizState.answers.length, sessionId, currentQuizAttemptId])

  // Track pet stats when pet dies
  useEffect(() => {
    if (!isAlive && deathTime && sessionId) {
      const lifetime = Math.floor((deathTime - birthTime) / 1000)
      const deaths = killStreak + 1
      
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pet_stats",
          data: {
            sessionId,
            lifetimeSeconds: lifetime,
            deaths,
          },
        }),
      }).catch(console.error)
    }
  }, [isAlive, deathTime, sessionId, birthTime, killStreak])

  // Initialize math punishment audio
  useEffect(() => {
    const audio = new Audio("/sound.mp3")
    audio.volume = 1.0
    audio.preload = "auto"
    mathPunishmentAudioRef.current = audio

    return () => {
      if (mathPunishmentAudioRef.current) {
        mathPunishmentAudioRef.current.pause()
        mathPunishmentAudioRef.current.src = ""
      }
    }
  }, [])

  const getLifetime = () => {
    const endTime = deathTime || Date.now()
    const diff = endTime - birthTime
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    const seconds = Math.floor((diff % (1000 * 60)) / 1000)
    return { days, hours, minutes, seconds }
  }

  useEffect(() => {
    if (!isAlive) return

    const interval = setInterval(() => {
      setStats((prev) => {
        const newStats = {
          health: Math.max(0, prev.health - 0.5),
          mood: Math.max(0, prev.mood - 0.3),
          hunger: Math.max(0, prev.hunger - 0.4),
          water: Math.max(0, prev.water - 0.5),
          quizScore: prev.quizScore,
          accuracy: prev.accuracy,
          streak: prev.streak,
          level: prev.level,
        }

        if (newStats.health <= 0 || newStats.water <= 0) {
          setIsAlive(false)
          const death = Date.now()
          setDeathTime(death)
          setPetMood("dead")
          setShowNameInput(true)
          // Reset answered questions for new lifetime
          setAnsweredQuestions(new Set())
          // Also reset quiz state
          setQuizState(createInitialQuizState())
        } else if (newStats.mood < 30 || newStats.hunger < 20) {
          setPetMood("sad")
        } else if (newStats.mood > 70 && newStats.hunger > 50) {
          setPetMood("happy")
        } else {
          setPetMood("neutral")
        }

        return newStats
      })
    }, 2000)

    return () => clearInterval(interval)
  }, [isAlive])

  const addChatMessage = (text: string, sender: "user" | "ai") => {
    const newMessage: ChatMessage = {
      id: Date.now(),
      text,
      sender,
      timestamp: new Date(),
    }
    setChatHistory((prev) => [...prev, newMessage])
  }

  // Fisher-Yates shuffle algorithm
  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    return shuffled
  }

  const getAvailableQuestions = (category: string): Question[] => {
    const allQuestions = category.startsWith("custom_") 
      ? (customCategories[category] || [])
      : (getQuestions(category) || [])
    const filtered = allQuestions.filter((q, index) => {
      // Check both question text and index keys
      const questionTextKey = `${category}_${q.question}`
      const questionIndexKey = `${category}_${index}`
      return !answeredQuestions.has(questionTextKey) && !answeredQuestions.has(questionIndexKey)
    })
    // Shuffle available questions to avoid predictable order
    return shuffleArray(filtered)
  }

  const generateQuestionViaAPI = async (category: string, previousQuestions: string[] = [], locationHint?: string): Promise<Question> => {
    try {
      const response = await fetch("/api/generate-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          previousQuestions,
          sessionId,
          locationHint,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to generate question")
      }

      const question = await response.json()
      return question
    } catch (error) {
      console.error("Error generating question:", error)
      throw error
    }
  }

  const handlePolygonSelect = async (polygon: { path: Array<{ lat: number; lng: number }> }) => {
    if (!isAlive || controlsLocked || quizState.isActive) return

    try {
      addChatMessage(`Analyzing selected area...`, "ai")
      
      const response = await fetch("/api/analyze-area", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ polygon }),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to analyze area")
      }
      
      const data = await response.json()
      
      // Display analysis in chat
      const analysisMessage = `📍 Location Analysis: ${data.locationName}\n\n` +
        `Area: ${data.areaKm2.toFixed(2)} km²\n` +
        `Center: ${data.center.lat.toFixed(6)}°N, ${data.center.lng.toFixed(6)}°E\n` +
        `Polygon Points: ${data.polygonPoints}\n\n` +
        `Analysis:\n${data.analysis}`
      
      addChatMessage(analysisMessage, "ai")
      
      // Track polygon selection
      if (sessionId) {
        try {
          await fetch("/api/track", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "polygon_select",
              data: {
                sessionId,
                locationName: data.locationName,
                country: data.country,
                areaKm2: data.areaKm2,
                polygonPoints: data.polygonPoints,
                center: data.center,
              },
            }),
          })
        } catch (error) {
          console.error("Error tracking polygon selection:", error)
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      addChatMessage(`Error analyzing area: ${errorMessage}`, "ai")
    }
  }

  const handleConfirmLocation = async () => {
    if (!pendingLocation) return

    const { lat, lng, locationName } = pendingLocation
    setShowLocationConfirm(false)

    try {
      addChatMessage(`Generating trivia about ${locationName}...`, "ai")
      
      const geocodeResponse = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`)
      const geocodeData = geocodeResponse.ok ? await geocodeResponse.json() : {}
      const resolvedLocationName = geocodeData.locationName || locationName || "this location"
      const country = geocodeData.country || null
      const administrativeArea = geocodeData.administrativeArea || null
      const locality = geocodeData.locality || null
      
      const question = await generateQuestionViaAPI(
        "geoguesser", 
        [], 
        `about ${resolvedLocationName}${country ? ` (${country})` : ""}`
      )
      
      // Track location click
      if (sessionId) {
        try {
          await fetch("/api/track", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "location_click",
              data: {
                sessionId,
                latitude: lat,
                longitude: lng,
                locationName: resolvedLocationName,
                country,
                administrativeArea,
                locality,
                geocodingData: geocodeData.geocodingData,
              },
            }),
          })
        } catch (error) {
          console.error("Error tracking location click:", error)
        }
      }
      
      // Start quiz with this location-based question
      setQuizState({
        category: "geoguesser",
        currentQuestionIndex: 0,
        answers: [],
        score: 0,
        streak: 0,
        isActive: true,
        apiGeneratedQuestions: [question],
        previousQuestionTexts: [question.question],
        localQuestionsShown: 0,
        usingAPI: true,
      })

      // Track quiz start
      if (sessionId) {
        try {
          const response = await fetch("/api/track", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "quiz_start",
              data: {
                sessionId,
                categoryName: "geoguesser",
                isApiGenerated: true,
              },
            }),
          })
          if (response.ok) {
            const data = await response.json()
            setCurrentQuizAttemptId(data.attemptId)
            setQuizStartTime(Date.now())
          }
        } catch (error) {
          console.error("Error tracking quiz start:", error)
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      addChatMessage(`Error generating question: ${errorMessage}`, "ai")
    } finally {
      setPendingLocation(null)
    }
  }

  const handleCancelLocation = () => {
    setShowLocationConfirm(false)
    setPendingLocation(null)
  }

  const handleStartQuiz = async (category: string) => {
    if (!isAlive) return
    if (!hasUserInteracted) {
      setHasUserInteracted(true)
    }
    
    // Always start with local questions (max 3), then switch to API
    // Exception: random category always uses API, custom categories use API
    const alwaysUseAPI = category === "random" || category.startsWith("custom_")
    
    // Track quiz start
    if (sessionId) {
      try {
        const response = await fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "quiz_start",
            data: {
              sessionId,
              categoryName: category,
              isApiGenerated: alwaysUseAPI,
            },
          }),
        })
        if (response.ok) {
          const data = await response.json()
          setCurrentQuizAttemptId(data.attemptId)
          setQuizStartTime(Date.now())
        }
      } catch (error) {
        console.error("Error tracking quiz start:", error)
      }
    }
    
    if (alwaysUseAPI) {
      try {
        const firstQuestion = await generateQuestionViaAPI(category, [])
        setQuizState({
          category: category,
          currentQuestionIndex: 0,
          answers: [],
          score: 0,
          streak: 0,
          isActive: true,
          apiGeneratedQuestions: [firstQuestion],
          previousQuestionTexts: [firstQuestion.question],
          localQuestionsShown: 0,
          usingAPI: true,
        })
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error"
        addChatMessage(`Error starting quiz: ${errorMessage}. Please check your OpenAI API key.`, "ai")
      }
      return
    }
    
    // For regular categories, start with local questions (max 3)
    const availableQuestions = getAvailableQuestions(category)
    if (availableQuestions.length === 0) {
      const categoryName = getCategoryName(category)
      addChatMessage(`No more questions available in ${categoryName}!`, "ai")
      // Reset answered questions for this category to allow replay
      setAnsweredQuestions((prev) => {
        const updated = new Set(prev)
        const allQuestions = getQuestions(category) || []
        for (let i = 0; i < allQuestions.length; i++) {
          updated.delete(`${category}_${i}`)
        }
        return updated
      })
      return
    }
    
    setQuizState({
      category: category,
      currentQuestionIndex: 0,
      answers: [],
      score: 0,
      streak: 0,
      isActive: true,
      localQuestionsShown: 0,
      usingAPI: false,
    })
  }

  const handleAnswerSubmit = async (answer: string): Promise<{ isCorrect: boolean; correctAnswer: string; explanation?: string }> => {
    if (!quizState.category || !quizState.isActive) {
      throw new Error("Quiz not active")
    }

    // Check if using API-generated questions
    const useAPI = quizState.usingAPI || false
    
    let currentQuestion: Question
    let originalIndex: number

    if (useAPI && quizState.apiGeneratedQuestions) {
      // Use API-generated questions
      const apiQuestions = quizState.apiGeneratedQuestions
      if (quizState.currentQuestionIndex >= apiQuestions.length) {
        throw new Error("Question index out of range")
      }
      currentQuestion = apiQuestions[quizState.currentQuestionIndex]
      originalIndex = quizState.currentQuestionIndex
    } else {
      // Use local questions
      const allQuestions: Question[] = quizState.category.startsWith("custom_")
        ? (customCategories[quizState.category] || [])
        : (getQuestions(quizState.category) || [])
      const availableQuestions = allQuestions
        .map((q: Question, idx: number) => ({ question: q, originalIndex: idx }))
        .filter((item, idx: number) => {
          const questionKey = `${quizState.category}_${item.originalIndex}`
          return !answeredQuestions.has(questionKey)
        })
      
      if (availableQuestions.length === 0) {
        throw new Error("No more questions available")
      }
      
      const currentQuestionData = availableQuestions[quizState.currentQuestionIndex % availableQuestions.length]
      currentQuestion = currentQuestionData.question
      originalIndex = currentQuestionData.originalIndex
    }

    try {
      const response = await fetch("/api/compare-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userAnswer: answer,
          correctAnswer: currentQuestion.correctAnswer,
          includeExplanation: showExplanations, // Will only return explanation for incorrect answers
          sessionId,
        }),
      })

      if (!response.ok) {
        let errorMessage = "Failed to compare answer"
        try {
          const errorData = await response.json()
          errorMessage = errorData.error || errorMessage
        } catch {
          // If response is not JSON, use default message
        }
        throw new Error(errorMessage)
      }

      const responseData = await response.json()
      
      if (!responseData || typeof responseData.isCorrect === 'undefined') {
        throw new Error("Invalid response from server")
      }

      const { isCorrect, score } = responseData
      const correctAnswer = currentQuestion.correctAnswer

      // Track answer submission
      if (sessionId && currentQuizAttemptId) {
        const timeTaken = quizStartTime ? Math.floor((Date.now() - quizStartTime) / 1000) : undefined
        fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "answer",
            data: {
              quizAttemptId: currentQuizAttemptId,
              questionText: currentQuestion.question,
              userAnswer: answer,
              correctAnswer,
              isCorrect,
              score: score || (isCorrect ? 1 : 0),
              explanation: responseData.explanation,
              difficulty: currentQuestion.difficulty,
              timeTakenSeconds: timeTaken,
            },
          }),
        }).catch(console.error)
        setQuizStartTime(Date.now()) // Reset for next question
      }

      // Add question and answer to chat
      const resultMessage = isCorrect 
        ? `✓ Correct! Q: ${currentQuestion.question} | Your answer: ${answer} | Correct: ${correctAnswer}`
        : `✗ Incorrect. Q: ${currentQuestion.question} | Your answer: ${answer} | Correct: ${correctAnswer}`
      addChatMessage(resultMessage, "ai")

      // Handle math wrong answer punishment
      if (quizState.category === "math" && !isCorrect) {
        setShowMathPunishment(true)
        setControlsLocked(true)
        
        // Play sound.mp3 starting at 0:34 for 15 seconds
        if (mathPunishmentAudioRef.current) {
          const audio = mathPunishmentAudioRef.current
          
          // Ensure audio is loaded and play
          const playAudio = async () => {
            try {
              // Wait for audio to be ready
              if (audio.readyState < 2) {
                await new Promise((resolve) => {
                  if (audio.readyState >= 2) {
                    resolve(undefined)
                  } else {
                    audio.addEventListener('canplaythrough', () => resolve(undefined), { once: true })
                    audio.load()
                  }
                })
              }
              
              // Set start time to 34 seconds
              audio.currentTime = 34
              
              // Play the audio
              await audio.play()
            } catch (error) {
              console.error("Error playing punishment audio:", error)
              // If autoplay fails, still show the overlay but unlock controls after timeout
              setTimeout(() => {
                setShowMathPunishment(false)
                setControlsLocked(false)
              }, 15000)
            }
          }
          
          playAudio()
          
          // Stop after 15 seconds
          setTimeout(() => {
            if (mathPunishmentAudioRef.current) {
              mathPunishmentAudioRef.current.pause()
            }
            setShowMathPunishment(false)
            setControlsLocked(false)
          }, 15000)
        }
      }

      // Mark question as answered using both question text and index for reliability
      const questionTextKey = `${quizState.category}_${currentQuestion.question}`
      const questionIndexKey = `${quizState.category}_${originalIndex}`
      setAnsweredQuestions((prev) => {
        const updated = new Set(prev)
        updated.add(questionTextKey)
        updated.add(questionIndexKey) // Keep index key for backward compatibility
        return updated
      })
      
      // Update question statistics
      const statsKey = `${quizState.category}_${currentQuestion.question}_${currentQuestion.correctAnswer}`
      setQuestionStats((prev) => {
        const newStats = { ...prev }
        if (!newStats[statsKey]) {
          newStats[statsKey] = { correct: 0, incorrect: 0 }
        }
        if (isCorrect) {
          newStats[statsKey].correct++
        } else {
          newStats[statsKey].incorrect++
        }
        localStorage.setItem("questionStats", JSON.stringify(newStats))
        return newStats
      })
      
      // Save API generated questions and answers
      if (useAPI && quizState.apiGeneratedQuestions) {
        const savedAPIQuestions = JSON.parse(localStorage.getItem("apiQuestions") || "[]")
        const questionData = {
          question: currentQuestion.question,
          correctAnswer: currentQuestion.correctAnswer,
          difficulty: currentQuestion.difficulty,
          userAnswer: answer,
          isCorrect,
          timestamp: Date.now(),
          category: quizState.category,
        }
        savedAPIQuestions.push(questionData)
        localStorage.setItem("apiQuestions", JSON.stringify(savedAPIQuestions))
      }
      
      // Save custom questions and answers
      if (quizState.category.startsWith("custom_")) {
        const savedCustomQuestions = JSON.parse(localStorage.getItem("customQuestions") || "[]")
        const questionData = {
          question: currentQuestion.question,
          correctAnswer: currentQuestion.correctAnswer,
          difficulty: currentQuestion.difficulty,
          userAnswer: answer,
          isCorrect,
          timestamp: Date.now(),
          category: quizState.category,
        }
        savedCustomQuestions.push(questionData)
        localStorage.setItem("customQuestions", JSON.stringify(savedCustomQuestions))
      }
      
      // Add answer to state immediately
      const newAnswers = [
        ...quizState.answers,
        {
          questionIndex: quizState.currentQuestionIndex,
          userAnswer: answer,
          isCorrect,
        },
      ]
      
      setQuizState((prev) => ({
        ...prev,
        answers: newAnswers,
        localQuestionsShown: prev.usingAPI ? prev.localQuestionsShown : (prev.localQuestionsShown || 0) + 1,
      }))

      // Update stats immediately
      setStats((prev) => {
        const newStats = { ...prev }
        if (isCorrect) {
          // Random reward between 15-25%
          const reward = 15 + Math.random() * 10
          
          newStats.health = Math.min(100, prev.health + reward)
          newStats.mood = Math.min(100, prev.mood + reward)
          newStats.hunger = Math.min(100, prev.hunger + reward)
          newStats.water = Math.min(100, prev.water + reward)
          
          // Show stat change notification
          setStatChanges({ stat: "⚡", change: Math.round(reward), isPositive: true })
          setShowStatChange(true)
        } else {
          // Random penalty between 5-10%
          const penalty = 5 + Math.random() * 5
          newStats.health = Math.max(0, prev.health - penalty)
          newStats.mood = Math.max(0, prev.mood - penalty)
          newStats.hunger = Math.max(0, prev.hunger - penalty)
          newStats.water = Math.max(0, prev.water - penalty)
          
          // Show stat change notification
          setStatChanges({ stat: "⚡", change: Math.round(penalty), isPositive: false })
          setShowStatChange(true)
        }
        return newStats
      })

      // Return result without advancing
      return { isCorrect, correctAnswer, explanation: responseData.explanation }
    } catch (error) {
      console.error("Error submitting answer:", error)
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      addChatMessage(`Error checking answer: ${errorMessage}. Please check your OpenAI API key.`, "ai")
      throw error
    }
  }

  const handleSkip = () => {
    if (!quizState.category || !quizState.isActive) return

    // Get current question
    const useAPI = quizState.usingAPI || false
    
    let currentQuestion: Question
    let originalIndex: number

    if (useAPI && quizState.apiGeneratedQuestions) {
      const apiQuestions = quizState.apiGeneratedQuestions
      if (quizState.currentQuestionIndex >= apiQuestions.length) return
      currentQuestion = apiQuestions[quizState.currentQuestionIndex]
      originalIndex = quizState.currentQuestionIndex
    } else {
      const allQuestions: Question[] = quizState.category.startsWith("custom_")
        ? (customCategories[quizState.category] || [])
        : (getQuestions(quizState.category) || [])
      const availableQuestions = allQuestions
        .map((q: Question, idx: number) => ({ question: q, originalIndex: idx }))
        .filter((item) => {
          const questionKey = `${quizState.category}_${item.originalIndex}`
          return !answeredQuestions.has(questionKey)
        })
      
      if (availableQuestions.length === 0) return
      
      const currentQuestionData = availableQuestions[quizState.currentQuestionIndex % availableQuestions.length]
      currentQuestion = currentQuestionData.question
      originalIndex = currentQuestionData.originalIndex
    }

    // Mark question as answered (incorrect) using both question text and index
    const questionTextKey = `${quizState.category}_${currentQuestion.question}`
    const questionIndexKey = `${quizState.category}_${originalIndex}`
    const updatedAnsweredQuestions = new Set([...answeredQuestions, questionTextKey, questionIndexKey])
    setAnsweredQuestions(updatedAnsweredQuestions)

    // Add skip message to chat
    addChatMessage(`⊘ Skipped. Q: ${currentQuestion.question} | Correct: ${currentQuestion.correctAnswer}`, "ai")

    // Add answer to state as incorrect
    const newAnswers = [
      ...quizState.answers,
      {
        questionIndex: quizState.currentQuestionIndex,
        userAnswer: "[SKIPPED]",
        isCorrect: false,
      },
    ]

    setQuizState((prev) => ({
      ...prev,
      answers: newAnswers,
    }))

    // Update stats with penalty
    setStats((prev) => {
      const newStats = { ...prev }
      const penalty = 5 + Math.random() * 5
      newStats.health = Math.max(0, prev.health - penalty)
      newStats.mood = Math.max(0, prev.mood - penalty)
      newStats.hunger = Math.max(0, prev.hunger - penalty)
      newStats.water = Math.max(0, prev.water - penalty)
      
      setStatChanges({ stat: "⚡", change: Math.round(penalty), isPositive: false })
      setShowStatChange(true)
      return newStats
    })

    // Move to next question with delay
    const newStreak = 0
    const newScore = quizState.score
    const newQuestionIndex = quizState.currentQuestionIndex + 1

    // Add delay before showing next question (increased from 1s to 3s)
    setTimeout(() => {
      const localQuestionsShown = quizState.localQuestionsShown || 0
      const shouldUseAPI = !quizState.usingAPI && localQuestionsShown >= 3 && quizState.category !== "random" && quizState.category !== null && !quizState.category.startsWith("custom_")
      const useAPIForNext = quizState.usingAPI || shouldUseAPI
      
      if (useAPIForNext && quizState.category) {
        // Generate next question via API
        const previousQuestions = quizState.previousQuestionTexts || []
        generateQuestionViaAPI(quizState.category, previousQuestions).then((nextQuestion) => {
          setQuizState((prev) => ({
            ...prev,
            currentQuestionIndex: newQuestionIndex,
            score: newScore,
            streak: newStreak,
            apiGeneratedQuestions: shouldUseAPI ? [nextQuestion] : [...(prev.apiGeneratedQuestions || []), nextQuestion],
            previousQuestionTexts: shouldUseAPI ? [nextQuestion.question] : [...(prev.previousQuestionTexts || []), nextQuestion.question],
            usingAPI: true,
          }))
        }).catch((error) => {
          console.error("Error generating next question:", error)
          addChatMessage("Error generating next question. Please try again.", "ai")
        })
      } else {
        // Use local questions - filter using updated answered questions
        const allQuestions = quizState.category ? (getQuestions(quizState.category) || []) : []
        const availableQuestions = allQuestions
          .map((q, idx) => ({ question: q, originalIndex: idx }))
          .filter((item) => {
            // Check both question text and index keys
            const questionTextKey = `${quizState.category}_${item.question.question}`
            const questionIndexKey = `${quizState.category}_${item.originalIndex}`
            return !updatedAnsweredQuestions.has(questionTextKey) && !updatedAnsweredQuestions.has(questionIndexKey)
          })
        
        if (availableQuestions.length === 0) {
          addChatMessage("No more questions available in this category!", "ai")
          setQuizState(createInitialQuizState())
          return
        }
        
        setQuizState((prev) => ({
          ...prev,
          currentQuestionIndex: newQuestionIndex % availableQuestions.length,
          score: newScore,
          streak: newStreak,
          localQuestionsShown: (prev.localQuestionsShown || 0) + 1,
        }))
      }
    }, 3000) // 3 second delay

    const correctCount = newAnswers.filter((a) => a.isCorrect).length
    const newAccuracy = (correctCount / newAnswers.length) * 100

    setStats((prev) => {
      const newStats = { ...prev }
      newStats.quizScore = newScore
      newStats.accuracy = newAccuracy
      newStats.streak = Math.max(prev.streak, newStreak)
      newStats.level = Math.floor(newScore / 100) + 1
      return newStats
    })
  }

  const handleNextQuestion = async () => {
    if (!quizState.category || !quizState.isActive) return

    const lastAnswer = quizState.answers[quizState.answers.length - 1]
    if (!lastAnswer) return

    const newStreak = lastAnswer.isCorrect ? quizState.streak + 1 : 0
    const newScore = quizState.score + (lastAnswer.isCorrect ? 100 : 0)
    const newQuestionIndex = quizState.currentQuestionIndex + 1

    // Check if we should switch to API after 3 local questions
    const localQuestionsShown = quizState.localQuestionsShown || 0
    const shouldUseAPI = !quizState.usingAPI && localQuestionsShown >= 3 && quizState.category !== "random" && !quizState.category.startsWith("custom_")
    const useAPI = quizState.usingAPI || shouldUseAPI

    if (useAPI && shouldUseAPI) {
      // Switch to API after 3 local questions
      try {
        const previousQuestions = quizState.previousQuestionTexts || []
        const nextQuestion = await generateQuestionViaAPI(quizState.category, previousQuestions)
        
        setQuizState((prev) => ({
          ...prev,
          currentQuestionIndex: newQuestionIndex,
          score: newScore,
          streak: newStreak,
          apiGeneratedQuestions: [nextQuestion],
          previousQuestionTexts: [nextQuestion.question],
          usingAPI: true,
        }))
      } catch (error) {
        console.error("Error generating next question:", error)
        addChatMessage("Error generating next question. Please try again.", "ai")
        return
      }
    } else if (useAPI && quizState.apiGeneratedQuestions) {
      // Continue with API-generated questions
      try {
        const previousQuestions = quizState.previousQuestionTexts || []
        const nextQuestion = await generateQuestionViaAPI(quizState.category, previousQuestions)
        
        setQuizState((prev) => ({
          ...prev,
          currentQuestionIndex: newQuestionIndex,
          score: newScore,
          streak: newStreak,
          apiGeneratedQuestions: [...(prev.apiGeneratedQuestions || []), nextQuestion],
          previousQuestionTexts: [...previousQuestions, nextQuestion.question],
        }))
      } catch (error) {
        console.error("Error generating next question:", error)
        addChatMessage("Error generating next question. Please try again.", "ai")
        return
      }
    } else {
      // Use local questions
      const allQuestions = quizState.category ? (getQuestions(quizState.category) || []) : []
      const availableQuestions = allQuestions
        .map((q, idx) => ({ question: q, originalIndex: idx }))
        .filter((item) => {
          // Check both question text and index keys
          const questionTextKey = `${quizState.category}_${item.question.question}`
          const questionIndexKey = `${quizState.category}_${item.originalIndex}`
          return !answeredQuestions.has(questionTextKey) && !answeredQuestions.has(questionIndexKey)
        })
      
      if (availableQuestions.length === 0) {
        addChatMessage("No more questions available in this category!", "ai")
        setQuizState(createInitialQuizState())
        return
      }

      // Shuffle to avoid predictable order (questions are already shuffled in QuizInterface)
      setQuizState((prev) => ({
        ...prev,
        currentQuestionIndex: newQuestionIndex % availableQuestions.length,
        score: newScore,
        streak: newStreak,
        localQuestionsShown: (prev.localQuestionsShown || 0) + 1,
      }))
    }

    const correctCount = quizState.answers.filter((a) => a.isCorrect).length
    const newAccuracy = (correctCount / quizState.answers.length) * 100

    setStats((prev) => {
      const newStats = { ...prev }
      newStats.quizScore = newScore
      newStats.accuracy = newAccuracy
      newStats.streak = Math.max(prev.streak, newStreak)
      newStats.level = Math.floor(newScore / 100) + 1
      return newStats
    })

    // Save progress
    if (quizState.category) {
      localStorage.setItem(`quizState_${quizState.category}`, JSON.stringify({
        category: quizState.category,
        currentQuestionIndex: newQuestionIndex,
        answers: quizState.answers,
        score: newScore,
        streak: newStreak,
      }))
    }
  }

  const handleCustomQuestion = async () => {
    if (!customQuestion.trim()) return
    
    addChatMessage(customQuestion, "user")
    setCustomQuestion("")
    
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: customQuestion, sessionId }),
      })

      if (response.ok) {
        const data = await response.json()
        addChatMessage(data.response || "I don't have a response for that.", "ai")
      } else {
        addChatMessage("Sorry, I'm having trouble responding right now.", "ai")
      }
    } catch (error) {
      console.error("Error sending custom question:", error)
      addChatMessage("Error connecting to AI. Please try again.", "ai")
    }
  }

  const handleAddCustomCategories = () => {
    if (!customCategoryList.trim()) return
    
    const lines = customCategoryList.split('\n').filter(line => line.trim())
    const newCategories: Record<string, Question[]> = {}
    
    lines.forEach((line, index) => {
      const parts = line.split('|').map(p => p.trim())
      if (parts.length >= 2) {
        const category = `custom_${index}`
        const question = parts[0]
        const answer = parts[1]
        const difficulty = parts[2] ? parseInt(parts[2]) || 1 : 1
        
        if (!newCategories[category]) {
          newCategories[category] = []
        }
        // Scale difficulty from 1-15 to 1-5 (3x easier)
        const scaledDifficulty = Math.max(1, Math.min(5, Math.ceil(difficulty / 3)))
        newCategories[category].push({
          question,
          correctAnswer: answer,
          difficulty: scaledDifficulty
        })
      }
    })
    
    const updated = { ...customCategories, ...newCategories }
    setCustomCategories(updated)
    localStorage.setItem("customCategories", JSON.stringify(updated))
    setCustomCategoryList("")
    addChatMessage(`Added ${Object.keys(newCategories).length} custom category/categories!`, "ai")
  }

  const handleToggleCategory = (categoryId: string) => {
    setActiveCategories(prev => {
      const newSet = new Set(prev)
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId)
      } else {
        newSet.add(categoryId)
      }
      localStorage.setItem("activeCategories", JSON.stringify(Array.from(newSet)))
      return newSet
    })
  }

  const handleUpdateCategory = (categoryId: string, updates: Partial<CategoryConfig>) => {
    setManagedCategories(prev => {
      const updated = prev.map(cat => 
        cat.id === categoryId ? { ...cat, ...updates } : cat
      )
      localStorage.setItem("managedCategories", JSON.stringify(updated))
      return updated
    })
  }

  const handleAddCategory = (category: CategoryConfig) => {
    setManagedCategories(prev => {
      if (prev.some(c => c.id === category.id)) {
        addChatMessage(`Category "${category.id}" already exists!`, "ai")
        return prev
      }
      const updated = [...prev, category]
      localStorage.setItem("managedCategories", JSON.stringify(updated))
      setActiveCategories(prevActive => {
        const newSet = new Set(prevActive)
        newSet.add(category.id)
        localStorage.setItem("activeCategories", JSON.stringify(Array.from(newSet)))
        return newSet
      })
      addChatMessage(`Added category "${category.name}"!`, "ai")
      return updated
    })
  }

  const handleDeleteCategory = (categoryId: string) => {
    if (categoryId.startsWith("custom_")) {
      setCustomCategories(prev => {
        const updated = { ...prev }
        delete updated[categoryId]
        localStorage.setItem("customCategories", JSON.stringify(updated))
        addChatMessage(`Deleted custom category "${categoryId}"!`, "ai")
        return updated
      })
      setActiveCategories(prev => {
        const newSet = new Set(prev)
        newSet.delete(categoryId)
        localStorage.setItem("activeCategories", JSON.stringify(Array.from(newSet)))
        return newSet
      })
    }
  }

  const getAveragePetLife = () => {
    if (leaderboard.length === 0) return 0
    const totalSeconds = leaderboard.reduce((sum, record) => {
      return sum + (record.lifetime.days * 86400 + record.lifetime.hours * 3600 + 
                    record.lifetime.minutes * 60 + record.lifetime.seconds)
    }, 0)
    return Math.floor(totalSeconds / leaderboard.length)
  }

  const formatTime = (seconds: number) => {
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    return `${days}d ${hours}h ${minutes}m ${secs}s`
  }

  const handleCloseQuiz = () => {
    // Save current quiz state before closing
    if (quizState.category) {
      localStorage.setItem(`quizState_${quizState.category}`, JSON.stringify({
        category: quizState.category,
        currentQuestionIndex: quizState.currentQuestionIndex,
        answers: quizState.answers,
        score: quizState.score,
        streak: quizState.streak,
      }))
    }
    setQuizState(createInitialQuizState())
  }

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || !isAlive || controlsLocked) return
    if (!hasUserInteracted) {
      setHasUserInteracted(true)
    }

    const message = inputMessage.trim()
    addChatMessage(message, "user")
    setInputMessage("")

    if (message.length < 15 && !isGreeting(message)) {
      setTimeout(() => {
        addChatMessage(getRandomRudeResponse(), "ai")
      }, 500)
      return
    }

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, sessionId }),
      })

      if (response.ok) {
        const data = await response.json()
        addChatMessage(data.response || "I don't have a response for that.", "ai")
      } else {
        addChatMessage("Sorry, I'm having trouble responding right now.", "ai")
      }
    } catch (error) {
      console.error("Error sending message:", error)
      addChatMessage("Error connecting to AI. Please try again.", "ai")
    }
  }

  const handleRememberGameComplete = () => {
    setShowRememberGame(false)
    setRememberGameRepeatCount((prev) => prev + 1)
    addChatMessage("Remember Game completed! Difficulty increased for next attempt.", "ai")
  }

  const handleFirstInteraction = () => {
    if (!hasUserInteracted) {
      setHasUserInteracted(true)
    }
  }

  const getPetEmoji = () => {
    switch (petMood) {
      case "dead":
        return "💀"
      case "sad":
        return "😢"
      case "neutral":
        return "😐"
      case "happy":
        return "😊"
    }
  }

  const generateSummary = (record: AILifeRecord): string => {
    const lifetimeSeconds = record.lifetime.days * 86400 + record.lifetime.hours * 3600 + record.lifetime.minutes * 60 + record.lifetime.seconds
    const avgStats = (record.finalStats.health + record.finalStats.mood + record.finalStats.hunger + record.finalStats.water) / 4
    const livedLong = lifetimeSeconds > 3600
    const highScore = record.finalStats.quizScore > 500
    const accurate = record.finalStats.accuracy > 70
    
    const parts: string[] = []
    if (livedLong) parts.push("long-lived")
    if (highScore) parts.push("high-scoring")
    if (accurate) parts.push("accurate")
    if (record.finalStats.level > 5) parts.push("experienced")
    if (avgStats > 60) parts.push("well-maintained")
    if (record.finalStats.streak > 10) parts.push("consistent")
    
    const descriptors = parts.length > 0 ? parts.join(", ") : "average"
    let summary = `${record.name} was a ${descriptors} AI that lived ${record.lifetime.days}d ${record.lifetime.hours}h, achieving ${record.finalStats.quizScore} points with ${record.finalStats.accuracy.toFixed(1)}% accuracy.`
    
    // Ensure exactly 20 words max
    const words = summary.split(" ")
    if (words.length > 20) {
      summary = words.slice(0, 20).join(" ") + "..."
    }
    
    return summary
  }

  const handleSaveLife = () => {
    const lifetime = getLifetime()
    const name = petName.trim() || `AI #${leaderboard.length + 1}`
    const record: AILifeRecord = {
      id: Date.now().toString(),
      name,
      birthTime,
      deathTime: deathTime || Date.now(),
      lifetime,
      finalStats: { ...stats },
      summary: ""
    }
    record.summary = generateSummary(record)
    
    const updated = [...leaderboard, record]
    setLeaderboard(updated)
    localStorage.setItem("aiLivesLeaderboard", JSON.stringify(updated))
    setShowNameInput(false)
  }

  const sortedLeaderboard = [...leaderboard].sort((a, b) => {
    let aVal: number | string = 0
    let bVal: number | string = 0
    
    switch (sortBy) {
      case "lifetime":
        aVal = a.lifetime.days * 86400 + a.lifetime.hours * 3600 + a.lifetime.minutes * 60 + a.lifetime.seconds
        bVal = b.lifetime.days * 86400 + b.lifetime.hours * 3600 + b.lifetime.minutes * 60 + b.lifetime.seconds
        break
      case "quizScore":
        aVal = a.finalStats.quizScore
        bVal = b.finalStats.quizScore
        break
      case "accuracy":
        aVal = a.finalStats.accuracy
        bVal = b.finalStats.accuracy
        break
      case "level":
        aVal = a.finalStats.level
        bVal = b.finalStats.level
        break
      case "name":
        aVal = a.name.toLowerCase()
        bVal = b.name.toLowerCase()
        break
    }
    
    if (sortBy === "name") {
      return sortOrder === "asc" ? (aVal < bVal ? -1 : 1) : (aVal > bVal ? -1 : 1)
    }
    return sortOrder === "asc" ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number)
  })

  const lifetime = getLifetime()

  if (!isAlive) {
    if (showNameInput) {
      return (
        <div className="min-h-screen bg-black flex items-center justify-center p-4">
          <Card className="max-w-2xl w-full bg-zinc-950 border-zinc-800 p-12 text-center">
            <div className="mb-8 text-8xl">🪦</div>
            <h1 className="text-4xl font-bold text-zinc-100 mb-4">AI Life Summary</h1>
            
            <div className="bg-zinc-900 p-6 rounded-lg border border-zinc-800 mb-6">
              <h2 className="text-xl text-zinc-300 mb-4">Final Stats</h2>
              <div className="grid grid-cols-2 gap-4 text-left mb-4">
                <div>
                  <div className="text-sm text-zinc-500 mb-1">Lifetime</div>
                  <div className="text-lg font-bold text-cyan-400">
                    {lifetime.days}d {lifetime.hours}h {lifetime.minutes}m {lifetime.seconds}s
                  </div>
                </div>
                <div>
                  <div className="text-sm text-zinc-500 mb-1">Quiz Score</div>
                  <div className="text-lg font-bold text-purple-400">{stats.quizScore}</div>
                </div>
                <div>
                  <div className="text-sm text-zinc-500 mb-1">Accuracy</div>
                  <div className="text-lg font-bold text-green-400">{stats.accuracy.toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-sm text-zinc-500 mb-1">Level</div>
                  <div className="text-lg font-bold text-yellow-400">{stats.level}</div>
                </div>
                <div>
                  <div className="text-sm text-zinc-500 mb-1">Best Streak</div>
                  <div className="text-lg font-bold text-orange-400">{stats.streak}</div>
                </div>
                <div>
                  <div className="text-sm text-zinc-500 mb-1">Final Health</div>
                  <div className="text-lg font-bold text-red-400">{Math.round(stats.health)}%</div>
                </div>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm text-zinc-400 mb-2">Name this AI (or leave blank for auto-numbering)</label>
              <Input
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                placeholder={`AI #${leaderboard.length + 1}`}
                className="bg-zinc-900 border-zinc-700 text-zinc-100 text-center text-lg"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    handleSaveLife()
                  }
                }}
                autoFocus
              />
            </div>

            <div className="flex gap-4 justify-center">
              <Button
                onClick={handleSaveLife}
                className="bg-purple-600 hover:bg-purple-700 text-white text-base px-6"
              >
                Save to Leaderboard
              </Button>
            </div>
          </Card>
        </div>
      )
    }
    
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <Card className="max-w-4xl w-full bg-zinc-950 border-zinc-800 p-12">
          <div className="flex justify-between items-start mb-8">
            <div className="text-center flex-1">
              <div className="mb-4 text-8xl">🪦</div>
              <h1 className="text-4xl font-bold text-zinc-100 mb-2">R.I.P. AI AL</h1>
              <p className="text-lg text-zinc-400">
                {birthTime && deathTime ? new Date(birthTime).toLocaleDateString() : ""} -{" "}
                {deathTime ? new Date(deathTime).toLocaleDateString() : ""}
              </p>
            </div>
            <Button
              onClick={() => setShowLeaderboard(!showLeaderboard)}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              {showLeaderboard ? "Hide" : "Show"} Leaderboard
            </Button>
          </div>

          {showLeaderboard ? (
            <div className="mb-8">
              <div className="flex gap-4 mb-4 items-center">
                <label className="text-sm text-zinc-400">Sort by:</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-zinc-900 border border-zinc-700 text-zinc-100 px-3 py-2 rounded"
                >
                  <option value="lifetime">Lifetime</option>
                  <option value="quizScore">Quiz Score</option>
                  <option value="accuracy">Accuracy</option>
                  <option value="level">Level</option>
                  <option value="name">Name</option>
                </select>
                <Button
                  onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                  className="bg-zinc-800 hover:bg-zinc-700 text-sm"
                >
                  {sortOrder === "asc" ? "↑ Asc" : "↓ Desc"}
                </Button>
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {sortedLeaderboard.length === 0 ? (
                  <p className="text-zinc-500 text-center py-8">No AI lives recorded yet</p>
                ) : (
                  sortedLeaderboard.map((record, index) => (
                    <div key={record.id} className="bg-zinc-900 p-4 rounded-lg border border-zinc-800">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="text-lg font-bold text-zinc-100">{record.name}</div>
                          <div className="text-xs text-zinc-500">
                            #{index + 1} • {record.lifetime.days}d {record.lifetime.hours}h {record.lifetime.minutes}m
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm text-purple-400 font-semibold">{record.finalStats.quizScore} pts</div>
                          <div className="text-xs text-zinc-500">{record.finalStats.accuracy.toFixed(1)}% acc</div>
                        </div>
                      </div>
                      <p className="text-sm text-zinc-400 italic">{record.summary}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="bg-zinc-900 p-6 rounded-lg border border-zinc-800 mb-8">
              <h2 className="text-xl text-zinc-300 mb-4">Time Lived</h2>
              <div className="grid grid-cols-4 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-purple-400">{lifetime.days}</div>
                  <div className="text-xs text-zinc-500">days</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-cyan-400">{lifetime.hours}</div>
                  <div className="text-xs text-zinc-500">hours</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-pink-400">{lifetime.minutes}</div>
                  <div className="text-xs text-zinc-500">minutes</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-orange-400">{lifetime.seconds}</div>
                  <div className="text-xs text-zinc-500">seconds</div>
                </div>
              </div>
            </div>
          )}

          <p className="text-sm text-zinc-500 italic mb-8 text-center">"gone but not forgotten... well, maybe forgotten"</p>
          <div className="flex gap-4 justify-center">
            <Button
              onClick={() => window.location.reload()}
              className="bg-purple-600 hover:bg-purple-700 text-white text-base px-6"
            >
              Resurrect New Pet
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  const backgroundImage = mounted && theme === "light" ? "/NICE.png" : "/DARK.png"

  return (
    <div className="min-h-screen p-4 md:p-8 relative" style={{
      backgroundImage: `url(${backgroundImage})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      backgroundAttachment: "fixed",
      transition: "background-image 0.5s ease-in-out"
    }}>
      {/* Math punishment overlay */}
      {showMathPunishment && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center pointer-events-auto">
          <img 
            src="/background1.png" 
            alt="Punishment background" 
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {quizState.isActive && quizState.category && (
        <QuizInterface
          category={quizState.category}
          quizState={quizState}
          onAnswerSubmit={handleAnswerSubmit}
          onNext={handleNextQuestion}
          onClose={handleCloseQuiz}
          onSkip={handleSkip}
          controlsLocked={controlsLocked}
          showExplanations={showExplanations}
          customQuestions={quizState.category.startsWith("custom_") ? customCategories[quizState.category] : undefined}
          loadedQuestions={loadedQuestions}
          answeredQuestions={answeredQuestions}
          onToggleChatbot={setChatbotVisibleDuringQuiz}
        />
      )}

      {showRememberGame && (
        <RememberGame
          repeatCount={rememberGameRepeatCount}
          onClose={() => setShowRememberGame(false)}
          onComplete={handleRememberGameComplete}
        />
      )}

      <CustomQuestionModal
        isOpen={showCustomQuestionModal}
        onClose={() => setShowCustomQuestionModal(false)}
        onSave={(updatedQuestions) => {
          const oldCount = Object.values(loadedQuestions).flat().length
          setLoadedQuestions(updatedQuestions)
          const newCount = Object.values(updatedQuestions).flat().length
          const addedCount = newCount - oldCount
          if (addedCount > 0) {
            try {
              localStorage.setItem("customQuestions", JSON.stringify(updatedQuestions))
              addChatMessage(`Added ${addedCount} new question${addedCount > 1 ? "s" : ""}!`, "ai")
            } catch (e) {
              console.error("Error saving questions:", e)
              addChatMessage("Questions added but failed to save to storage.", "ai")
            }
          }
        }}
        existingQuestions={loadedQuestions}
      />

      <CategoryManagementModal
        isOpen={showCategoryManagementModal}
        onClose={() => setShowCategoryManagementModal(false)}
        categories={managedCategories}
        activeCategories={activeCategories}
        onToggleCategory={handleToggleCategory}
        onUpdateCategory={handleUpdateCategory}
        onAddCategory={handleAddCategory}
        onDeleteCategory={handleDeleteCategory}
        loadedQuestions={loadedQuestions}
        customCategories={customCategories}
      />

      <LocationConfirmDialog
        isOpen={showLocationConfirm}
        locationName={pendingLocation?.locationName}
        coordinates={pendingLocation ? { lat: pendingLocation.lat, lng: pendingLocation.lng } : { lat: 0, lng: 0 }}
        onConfirm={handleConfirmLocation}
        onCancel={handleCancelLocation}
      />

      <div className="mx-auto">
        {/* Creative Dashboard Header */}
        <Card className="bg-gradient-to-r from-zinc-900/95 via-black/90 to-zinc-900/95 backdrop-blur border-zinc-800 mb-6 max-w-[95vw] mx-auto">
          <div className="p-6">
            <div className="flex items-center justify-between gap-6">
              {/* Left: Pet Emoji & Name */}
              <div className="flex items-center gap-6">
                <div className="relative">
                  <div className="text-8xl animate-bounce">{getPetEmoji()}</div>
                  {!isAlive && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-4xl animate-pulse">💀</span>
                    </div>
                  )}
                </div>
                <div>
                  <h1 className="text-4xl font-bold text-zinc-100 mb-1">AI AL</h1>
                  <p className="text-sm text-zinc-400 capitalize">{petMood} • Level {stats.level}</p>
                  <div className="text-xs text-zinc-500 mt-1 font-mono">
                    {lifetime.days}d {lifetime.hours}h {lifetime.minutes}m {lifetime.seconds}s
                  </div>
                </div>
              </div>

              {/* Center: Stats Bars */}
              <div className="flex-1 grid grid-cols-2 gap-4 max-w-2xl">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-red-400">HEALTH</span>
                    <span className="text-xs text-zinc-400">{Math.round(stats.health)}%</span>
                  </div>
                  <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-red-400 transition-all rounded-full"
                      style={{ width: `${stats.health}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-yellow-400">MOOD</span>
                    <span className="text-xs text-zinc-400">{Math.round(stats.mood)}%</span>
                  </div>
                  <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-yellow-400 transition-all rounded-full"
                      style={{ width: `${stats.mood}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-orange-400">HUNGER</span>
                    <span className="text-xs text-zinc-400">{Math.round(stats.hunger)}%</span>
                  </div>
                  <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-orange-400 transition-all rounded-full"
                      style={{ width: `${stats.hunger}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-blue-400">WATER</span>
                    <span className="text-xs text-zinc-400">{Math.round(stats.water)}%</span>
                  </div>
                  <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-400 transition-all rounded-full"
                      style={{ width: `${stats.water}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Right: Quick Stats & Controls */}
              <div className="flex flex-col items-end gap-4">
                <div className="flex gap-4">
                  <div className="text-center bg-zinc-900/50 px-4 py-2 rounded-lg border border-zinc-700">
                    <div className="text-xs text-zinc-500 mb-1">STREAK</div>
                    <div className="text-2xl font-bold text-yellow-400">{stats.streak}</div>
                  </div>
                  <div className="text-center bg-zinc-900/50 px-4 py-2 rounded-lg border border-zinc-700">
                    <div className="text-xs text-zinc-500 mb-1">SCORE</div>
                    <div className="text-2xl font-bold text-purple-400">{stats.quizScore}</div>
                  </div>
                  <div className="text-center bg-zinc-900/50 px-4 py-2 rounded-lg border border-zinc-700">
                    <div className="text-xs text-zinc-500 mb-1">ACC</div>
                    <div className="text-2xl font-bold text-green-400">{stats.accuracy.toFixed(0)}%</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      if (!isAlive) return
                      setIsAlive(false)
                      setDeathTime(Date.now())
                      setPetMood("dead")
                      setStats((prev) => ({
                        ...prev,
                        health: 0,
                        water: 0,
                      }))
                      setShowNameInput(true)
                      setAnsweredQuestions(new Set())
                    }}
                    className="bg-red-900/30 backdrop-blur border border-red-700 hover:bg-red-900/50"
                    title="Kill AI"
                    disabled={!isAlive || controlsLocked}
                  >
                    <Skull className="h-5 w-5 text-red-400" />
                  </Button>
                  <ThemeToggle />
                  <AudioPlayer 
                    muted={soundMuted} 
                    onToggleMute={() => {
                      handleFirstInteraction()
                      setSoundMuted(!soundMuted)
                    }}
                    userInteracted={hasUserInteracted}
                  />
                </div>
              </div>
            </div>

            {/* Stat Change Notification */}
            {showStatChange && statChanges && (
              <div className="mt-4 flex justify-center">
                <div
                  className={`bg-black/80 backdrop-blur px-6 py-2 rounded-lg border flex items-center ${
                    statChanges.isPositive ? "border-green-500" : "border-red-500"
                  } transition-all duration-300 animate-pulse`}
                >
                  <div className={`text-sm font-semibold ${statChanges.isPositive ? "text-green-400" : "text-red-400"}`}>
                    {statChanges.isPositive ? "+" : "-"}{statChanges.change}% {statChanges.stat}
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>

        <div className="grid grid-cols-12 gap-6 max-w-[95vw] mx-auto">
          {/* Map Section - Takes up more space */}
          <div className="col-span-8">
            <Card className="bg-black/80 backdrop-blur border-zinc-800 p-4 h-[calc(100vh-200px)] flex flex-col">
              <h3 className="text-lg font-bold text-zinc-100 mb-3">🌍 Select an Area on the Map</h3>
              <div className="flex-1 min-h-0">
                <Map3D 
                  onPolygonSelect={handlePolygonSelect}
                  isDisabled={!isAlive || controlsLocked || quizState.isActive}
                />
              </div>
              <p className="text-xs text-zinc-500 mt-2 text-center">
                Click to start drawing a polygon. Click to add points. Double-click to finish and analyze the area.
              </p>
            </Card>
          </div>

          {/* Chat Section - Smaller on the right */}
          <div className="col-span-4 space-y-6">
            <Card className={`bg-black/80 backdrop-blur border-zinc-800 p-6 flex flex-col transition-all duration-300 h-[calc(100vh-200px)] ${quizState.isActive && !chatbotVisibleDuringQuiz ? 'opacity-0 pointer-events-none h-0 overflow-hidden p-0 mb-0' : 'opacity-100'}`}>
              <h2 className="text-xl font-bold text-zinc-100 mb-4">Chat</h2>

              <div className="flex-1 overflow-y-auto mb-4 space-y-3">
                {chatHistory.length === 0 ? (
                  <div className="text-center text-zinc-600 mt-8">
                    <p className="text-sm mb-2">no messages yet...</p>
                    <p className="text-xs">select an area on the map</p>
                  </div>
                ) : (
                  chatHistory.map((msg) => (
                    <div key={msg.id} className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[85%] px-3 py-2 rounded-lg ${
                          msg.sender === "user"
                            ? "bg-purple-600 text-white rounded-br-none"
                            : "bg-zinc-800 text-zinc-100 rounded-bl-none"
                        }`}
                      >
                        <div className="text-xs opacity-60 mb-1">{msg.sender === "user" ? "YOU" : "AI"}</div>
                        <div className="text-sm font-mono whitespace-pre-wrap">{msg.text}</div>
                        <div className="text-xs opacity-50 mt-1">{msg.timestamp.toLocaleTimeString()}</div>
                      </div>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              <div className="flex gap-2">
                <Input
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      handleSendMessage()
                    }
                  }}
                  placeholder="say something..."
                  className="bg-zinc-900 border-zinc-700 text-zinc-100 text-sm"
                  disabled={controlsLocked}
                />
                <Button 
                  onClick={handleSendMessage} 
                  className="bg-purple-600 hover:bg-purple-700"
                  disabled={controlsLocked}
                  size="icon"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </Card>

            {/* Quiz Controls */}
            <Card className="bg-black/80 backdrop-blur border-zinc-800 p-6">
              <h3 className="text-xl font-bold text-zinc-100 mb-4">Quiz Controls</h3>
              <div className="space-y-4">
                <Button
                  onClick={() => handleStartQuiz("random")}
                  className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 h-12 text-lg font-bold italic text-white"
                  disabled={quizState.isActive || controlsLocked}
                >
                  🎲 Random Quiz
                </Button>
                
                <div className="space-y-2">
                  <label className="text-xs text-zinc-400 flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={showExplanations}
                      onChange={(e) => setShowExplanations(e.target.checked)}
                      className="w-4 h-4"
                    />
                    Show Explanations
                  </label>
                  <label className="text-xs text-zinc-400 flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={useBrandNewAPIQuestions}
                      onChange={(e) => setUseBrandNewAPIQuestions(e.target.checked)}
                      className="w-4 h-4"
                    />
                    Brand New API Questions
                  </label>
                </div>
              </div>
            </Card>

            {/* Category Management */}
            <Card className="bg-black/80 backdrop-blur border-zinc-800 p-6">
              <h3 className="text-xl font-bold text-zinc-100 mb-4">Category Management</h3>
              <div className="space-y-4">
                <Button
                  onClick={() => setShowCategoryManagementModal(true)}
                  className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 h-12 text-base font-semibold"
                  disabled={controlsLocked}
                >
                  📁 Manage Categories
                </Button>
                <div className="text-xs text-zinc-500 text-center">
                  {activeCategories.size} active • {managedCategories.length + Object.keys(customCategories).length} total
                </div>
                <Button
                  onClick={() => setShowCustomQuestionModal(true)}
                  className="w-full bg-green-600 hover:bg-green-700"
                  disabled={controlsLocked}
                >
                  ➕ Add Questions via Modal
                </Button>
              </div>
            </Card>
          </div>
        </div>
        
        <div className="max-w-[95vw] mx-auto mt-6">
          <Card className="bg-black/80 backdrop-blur border-zinc-800 p-6">
            <h3 className="text-xl font-bold text-zinc-100 mb-4">User Stats & Trends</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-zinc-900 p-4 rounded-lg">
                <div className="text-xs text-zinc-500 mb-1">KILL STREAK</div>
                <div className="text-2xl font-bold text-red-400">{killStreak}</div>
              </div>
              <div className="bg-zinc-900 p-4 rounded-lg">
                <div className="text-xs text-zinc-500 mb-1">AVG PET LIFE</div>
                <div className="text-2xl font-bold text-cyan-400">{formatTime(getAveragePetLife())}</div>
              </div>
              <div className="bg-zinc-900 p-4 rounded-lg">
                <div className="text-xs text-zinc-500 mb-1">TOTAL LIVES</div>
                <div className="text-2xl font-bold text-purple-400">{leaderboard.length}</div>
              </div>
              <div className="bg-zinc-900 p-4 rounded-lg">
                <div className="text-xs text-zinc-500 mb-1">CURRENT STREAK</div>
                <div className="text-2xl font-bold text-yellow-400">{stats.streak}</div>
              </div>
            </div>
          </Card>
        </div>

        <div className="max-w-[95vw] mx-auto mt-6">
          <Card className="bg-black/80 backdrop-blur border-zinc-800 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-zinc-100">Question Management</h3>
              <Button
                onClick={() => setShowCustomQuestionModal(true)}
                className="bg-cyan-600 hover:bg-cyan-700 text-white"
              >
                Add Custom Questions
              </Button>
            </div>
            <div className="space-y-4">
              <div className="text-sm text-zinc-400 mb-4">
                View question statistics. Use the button above to add custom questions through a popup interface.
              </div>
              <div className="max-h-[400px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-zinc-900">
                    <tr className="border-b border-zinc-700">
                      <th className="text-left p-2 text-zinc-300">Category</th>
                      <th className="text-left p-2 text-zinc-300">Question</th>
                      <th className="text-center p-2 text-zinc-300">Correct</th>
                      <th className="text-center p-2 text-zinc-300">Incorrect</th>
                      <th className="text-center p-2 text-zinc-300">Difficulty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(loadedQuestions).map(([category, questions]) =>
                      questions.map((q, idx) => {
                        const statsKey = `${category}_${q.question}_${q.correctAnswer}`
                        const stats = questionStats[statsKey] || { correct: 0, incorrect: 0 }
                        return (
                          <tr key={`${category}-${idx}`} className="border-b border-zinc-800 hover:bg-zinc-900/50">
                            <td className="p-2 text-zinc-400">{category}</td>
                            <td className="p-2 text-zinc-200">{q.question}</td>
                            <td className="p-2 text-center text-green-400">{stats.correct}</td>
                            <td className="p-2 text-center text-red-400">{stats.incorrect}</td>
                            <td className="p-2 text-center text-zinc-400">{q.difficulty}</td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </Card>
        </div>

        <p className="text-center text-zinc-600 text-xs mt-6">
          stats decay over time. keep your pet alive or face the consequences
        </p>
      </div>
    </div>
  )
}
