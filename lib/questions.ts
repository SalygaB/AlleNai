export interface Question {
  question: string
  correctAnswer: string
  difficulty: number // 1-5, where 1 is easiest (scaled down from 1-15)
  hint?: string
  order?: number // Order within category
  requiresGraph?: boolean // For math and other questions that benefit from graphs
}

export interface CategoryConfig {
  id: string
  name: string
  description?: string
}

export type CategoryId = CategoryConfig["id"]

export type QuestionsByCategory = Record<string, Question[]>

export const CATEGORIES: CategoryConfig[] = [
  { id: "water", name: "Water" },
  { id: "alcohol", name: "Alcohol" },
  { id: "meat", name: "Meat" },
  { id: "vegans", name: "Vegans" },
  { id: "math", name: "Math" },
  { id: "cars", name: "Cars" },
  { id: "tech", name: "Tech" },
  { id: "history", name: "History" },
  { id: "geoguesser", name: "Geoguesser" },
  { id: "big-tobacco", name: "Big Tobacco" },
  { id: "jamaica", name: "Jamaica" },
  { id: "remember-game", name: "Remember Game" },
]

export const QUESTIONS: QuestionsByCategory = {}

export const getQuestions = (categoryId: string): Question[] =>
  QUESTIONS[categoryId] ?? []

export const getCategoryName = (categoryId: string): string => {
  const category = CATEGORIES.find(c => c.id === categoryId)
  return category?.name ?? categoryId
}

export const getCategoryById = (categoryId: string): CategoryConfig | undefined =>
  CATEGORIES.find(c => c.id === categoryId)

export const categoryExists = (categoryId: string): boolean =>
  CATEGORIES.some(c => c.id === categoryId)

